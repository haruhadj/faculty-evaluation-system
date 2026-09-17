import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { HTTPException } from "hono/http-exception";
import {
  archiveSchema,
  assignmentSchema,
  bulkAssignmentSchema,
  emailSchema,
  passwordSchema,
  periodSchema,
  resourceIdSchema,
} from "@shared/schemas";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { AuthProfile } from "./supabase";
import { adminClientOrThrow } from "./http";
import { deleteAccount } from "./account-deletion";

export const administration = new Hono<{
  Variables: {
    profile: AuthProfile;
    supabase: SupabaseClient;
    user: User;
  };
}>();
type AdministrationContext = Context<{
  Variables: {
    profile: AuthProfile;
    supabase: SupabaseClient;
    user: User;
  };
}>;
administration.use("*", async (c, next) => {
  if (c.get("profile").role !== "admin")
    throw new HTTPException(403, { message: "Administrator access required" });
  await next();
});
function checked<T>(result: { data: T; error: { message: string } | null }) {
  if (result.error)
    throw new HTTPException(400, { message: result.error.message });
  return result.data;
}
administration.get("/accounts", async c =>
  c.json({ data: await listAccounts(c) })
);
administration.patch(
  "/accounts/:id",
  zValidator("param", resourceIdSchema),
  zValidator("json", archiveSchema),
  async c => {
    checked(
      await c.get("supabase").rpc("archive_account", {
        p_id: c.req.valid("param").id,
        p_archive: c.req.valid("json").archived,
      })
    );
    return c.json({ success: true });
  }
);
administration.delete(
  "/accounts/:id",
  zValidator("param", resourceIdSchema),
  async c => {
    await deleteAccount(
      c.get("supabase"),
      adminClientOrThrow(),
      c.req.valid("param").id
    );
    return c.json({ success: true });
  }
);
administration.patch(
  "/accounts/:id/password",
  zValidator("param", resourceIdSchema),
  zValidator("json", passwordSchema),
  async c => {
    const id = c.req.valid("param").id;
    await requireActiveAccount(c, id);
    const admin = adminClientOrThrow();
    const account = await admin.auth.admin.getUserById(id);
    if (account.error || !account.data.user)
      throw new HTTPException(404, { message: "Account not found" });

    const result = await admin.auth.admin.updateUserById(id, {
      password: c.req.valid("json").password,
      user_metadata: {
        ...account.data.user.user_metadata,
        force_password_change: true,
      },
    });
    if (result.error)
      throw new HTTPException(400, { message: result.error.message });
    await recordCredentialActivity(admin, c.get("user").id, "PASSWORD_RESET");
    return c.json({ success: true });
  }
);
administration.patch(
  "/accounts/:id/email",
  zValidator("param", resourceIdSchema),
  zValidator("json", emailSchema),
  async c => {
    const id = c.req.valid("param").id;
    const email = c.req.valid("json").email.trim().toLowerCase();
    await requireActiveAccount(c, id);
    const admin = adminClientOrThrow();

    const accounts = await listAuthUsers(admin);
    const duplicate = accounts.find(
      account => account.id !== id && account.email?.toLowerCase() === email
    );
    if (duplicate)
      throw new HTTPException(409, {
        message: "An account with this email already exists",
      });

    const result = await admin.auth.admin.updateUserById(id, {
      email,
      email_confirm: true,
    });
    if (result.error)
      throw new HTTPException(400, { message: result.error.message });
    await recordCredentialActivity(admin, c.get("user").id, "EMAIL_CHANGED");
    return c.json({ success: true, email });
  }
);
administration.get("/activity", async c =>
  c.json({
    data: checked(
      await c
        .get("supabase")
        .from("admin_activity")
        .select("id,entity,action,created_at")
        .order("created_at", { ascending: false })
        .limit(20)
    ),
  })
);

async function requireActiveAccount(c: AdministrationContext, id: string) {
  const profile = checked(
    await c
      .get("supabase")
      .from("profiles")
      .select("id,archived_at")
      .eq("id", id)
      .maybeSingle()
  );
  if (!profile || profile.archived_at)
    throw new HTTPException(400, {
      message: "An active configured account is required",
    });
}

async function listAccounts(c: AdministrationContext) {
  const profiles = checked(
    await c
      .get("supabase")
      .from("profiles")
      .select("id,full_name,role,archived_at")
      .order("full_name")
  ) as Array<{
    id: string;
    full_name: string;
    role: string;
    archived_at: string | null;
  }>;
  const authUsers = await listAuthUsers(adminClientOrThrow());
  const usersById = new Map(authUsers.map(user => [user.id, user]));

  return profiles.map(profile => {
    const user = usersById.get(profile.id);
    return {
      ...profile,
      email: user?.email ?? null,
      last_sign_in_at: user?.last_sign_in_at ?? null,
      password_change_required: Boolean(
        user?.user_metadata?.force_password_change
      ),
    };
  });
}

async function listAuthUsers(admin: SupabaseClient) {
  const users: User[] = [];
  for (let page = 1; ; page += 1) {
    const result = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (result.error)
      throw new HTTPException(503, {
        message: "Account lookup is temporarily unavailable. Try again.",
      });
    users.push(...result.data.users);
    if (result.data.users.length < 1000) return users;
  }
}

async function recordCredentialActivity(
  admin: SupabaseClient,
  actorId: string,
  action: string
) {
  const result = await admin
    .from("admin_activity")
    .insert({ actor_id: actorId, entity: "auth.users", action });
  if (result.error)
    console.error("Could not record credential administration activity", {
      action,
      error: result.error.message,
    });
}
administration.post("/periods", zValidator("json", periodSchema), async c => {
  const p = c.req.valid("json");
  return c.json(
    {
      data: checked(
        await c
          .get("supabase")
          .from("evaluation_periods")
          .insert({
            school_year: p.schoolYear,
            semester: p.semester,
            is_active: p.isActive,
            due_at: p.dueAt,
          })
          .select()
          .single()
      ),
    },
    201
  );
});
administration.patch(
  "/periods/:id",
  zValidator("param", resourceIdSchema),
  zValidator("json", periodSchema),
  async c => {
    const p = c.req.valid("json");
    return c.json({
      data: checked(
        await c
          .get("supabase")
          .from("evaluation_periods")
          .update({
            school_year: p.schoolYear,
            semester: p.semester,
            is_active: p.isActive,
            due_at: p.dueAt,
          })
          .eq("id", c.req.valid("param").id)
          .select()
          .single()
      ),
    });
  }
);
administration.post(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    return c.json(
      {
        data: checked(
          await c
            .get("supabase")
            .from("faculty_assignments")
            .insert({
              faculty_id: a.facultyId,
              student_id: a.studentId,
              period_id: a.periodId,
              course_code: a.courseCode,
            })
            .select()
            .single()
        ),
      },
      201
    );
  }
);
administration.post(
  "/assignment-rules",
  zValidator("json", bulkAssignmentSchema),
  async c => {
    const rule = c.req.valid("json");
    const supabase = c.get("supabase");
    const period = checked(
      await supabase
        .from("evaluation_periods")
        .select("id, is_active")
        .eq("id", rule.periodId)
        .maybeSingle()
    );
    if (!period)
      throw new HTTPException(404, { message: "Evaluation period not found" });
    if (!period.is_active)
      throw new HTTPException(400, {
        message: "Bulk assignments are available only for the open period",
      });

    const savedRule = checked(
      await supabase
        .from("evaluation_assignment_rules")
        .upsert(
          {
            faculty_id: rule.facultyId,
            period_id: rule.periodId,
            student_course: rule.studentCourse ?? null,
            year_level: rule.yearLevel ?? null,
            course_code: rule.courseCode ?? null,
          },
          { onConflict: "faculty_id,period_id,rule_key" }
        )
        .select("id")
        .single()
    );
    if (!savedRule)
      throw new HTTPException(400, {
        message: "Could not save assignment rule",
      });
    let studentsQuery = supabase
      .from("students")
      .select("id, course, year_level, profile:profiles!inner(archived_at)")
      .is("profile.archived_at", null);
    if (rule.studentCourse)
      studentsQuery = studentsQuery.eq("course", rule.studentCourse);
    if (rule.yearLevel)
      studentsQuery = studentsQuery.eq("year_level", rule.yearLevel);
    const students = checked(await studentsQuery);
    const assignments = (students ?? []).map(student => ({
      faculty_id: rule.facultyId,
      student_id: student.id,
      period_id: rule.periodId,
      course_code: rule.courseCode ?? null,
    }));
    if (assignments.length)
      checked(
        await supabase.from("faculty_assignments").upsert(assignments, {
          onConflict: "faculty_id,student_id,period_id",
          ignoreDuplicates: true,
        })
      );
    return c.json(
      {
        data: { ruleId: savedRule.id, matchedStudents: assignments.length },
      },
      201
    );
  }
);
administration.patch(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    return c.json({
      data: checked(
        await c
          .get("supabase")
          .from("faculty_assignments")
          .update({ course_code: a.courseCode ?? null })
          .eq("faculty_id", a.facultyId)
          .eq("student_id", a.studentId)
          .eq("period_id", a.periodId)
          .select()
          .single()
      ),
    });
  }
);
administration.delete(
  "/assignments",
  zValidator("json", assignmentSchema),
  async c => {
    const a = c.req.valid("json");
    checked(
      await c
        .get("supabase")
        .from("faculty_assignments")
        .delete()
        .eq("faculty_id", a.facultyId)
        .eq("student_id", a.studentId)
        .eq("period_id", a.periodId)
    );
    return c.body(null, 204);
  }
);
