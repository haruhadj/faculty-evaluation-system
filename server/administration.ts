import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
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
import { isLegacySchemaError } from "./schema-compat";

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
function checked<T>(result: {
  data: T | null;
  error: { message: string } | null;
}) {
  if (result.error)
    throw new HTTPException(400, { message: result.error.message });
  return result.data as T;
}
administration.get("/accounts", async c =>
  c.json({ data: await listAccounts(c) })
);
administration.get("/reporting-control", async c => {
  const result = await adminClientOrThrow()
    .from("security_controls")
    .select("reports_enabled,updated_at")
    .eq("id", true)
    .maybeSingle();
  const control = checked(result);
  if (!control)
    throw new HTTPException(503, {
      message: "Reporting control is not configured",
    });
  return c.json({ data: control });
});
administration.patch(
  "/reporting-control",
  zValidator("json", z.object({ reportsEnabled: z.boolean() })),
  async c => {
    const reportsEnabled = c.req.valid("json").reportsEnabled;
    const admin = adminClientOrThrow();
    const result = await admin
      .from("security_controls")
      .update({
        reports_enabled: reportsEnabled,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true)
      .select("reports_enabled,updated_at")
      .single();
    const control = checked(result);
    await recordSecurityControlActivity(
      admin,
      c.get("user").id,
      reportsEnabled ? "REPORTS_ENABLED" : "REPORTS_DISABLED"
    );
    return c.json({ data: control });
  }
);
administration.patch(
  "/accounts/:id",
  zValidator("param", resourceIdSchema),
  zValidator("json", archiveSchema),
  async c => {
    const targetId = c.req.valid("param").id;
    const archived = c.req.valid("json").archived;
    checked(
      await c.get("supabase").rpc("archive_account", {
        p_id: targetId,
        p_archive: archived,
      })
    );
    await recordCredentialActivity(
      adminClientOrThrow(),
      c.get("user").id,
      targetId,
      archived ? "ACCOUNT_ARCHIVED" : "ACCOUNT_RESTORED"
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
      throw new HTTPException(400, {
        message: "Account credentials could not be found",
      });
    const existingSessionVersion =
      account.data.user.app_metadata.session_version;
    const nextSessionVersion =
      typeof existingSessionVersion === "number" &&
      Number.isInteger(existingSessionVersion) &&
      existingSessionVersion >= 0
        ? existingSessionVersion + 1
        : 1;
    const restricted = await admin
      .from("profiles")
      .update({
        must_change_password: false,
        session_version: nextSessionVersion,
      })
      .eq("id", id)
      .select("id")
      .single();
    if (restricted.error || !restricted.data)
      throw new HTTPException(503, {
        message: "Could not restrict account before resetting its password",
      });
    const result = await admin.auth.admin.updateUserById(id, {
      password: c.req.valid("json").password,
      app_metadata: {
        ...account.data.user.app_metadata,
        session_version: nextSessionVersion,
      },
    });
    if (result.error)
      throw new HTTPException(400, { message: result.error.message });
    await recordCredentialActivity(
      admin,
      c.get("user").id,
      id,
      "PASSWORD_RESET"
    );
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
    await recordCredentialActivity(
      admin,
      c.get("user").id,
      id,
      "EMAIL_CHANGED"
    );
    return c.json({ success: true, email });
  }
);
administration.get("/activity", async c => {
  const supabase = c.get("supabase");
  let result: any = await supabase
    .from("admin_activity")
    .select("id,actor_id,target_id,entity,action,reason_category,created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  let legacy = false;
  if (isLegacySchemaError(result.error)) {
    legacy = true;
    result = await supabase
      .from("admin_activity")
      .select("id,actor_id,entity,action,created_at")
      .order("created_at", { ascending: false })
      .limit(20);
  }
  const rows = checked<any[]>(result) ?? [];
  if (legacy) {
    const actorIds = [
      ...new Set(rows.map(row => row.actor_id).filter(Boolean)),
    ] as string[];
    const profiles = actorIds.length
      ? await supabase
          .from("profiles")
          .select("id,full_name")
          .in("id", actorIds)
      : { data: [], error: null };
    const actorNames = new Map(
      (profiles.data ?? []).map(
        (profile: { id: string; full_name: string }) => [
          profile.id,
          profile.full_name,
        ]
      )
    );
    return c.json({
      data: rows.map(row => ({
        ...row,
        target_id: null,
        reason_category: null,
        actor_name: row.actor_id
          ? (actorNames.get(row.actor_id) ?? "Account")
          : "System",
        target_name: null,
      })),
    });
  }
  const ids = [
    ...new Set(
      rows.flatMap(row => [row.actor_id, row.target_id]).filter(Boolean)
    ),
  ] as string[];
  const people = ids.length
    ? (checked<any[]>(
        await adminClientOrThrow()
          .from("profiles")
          .select("id,full_name")
          .in("id", ids)
      ) ?? [])
    : [];
  const names = new Map(people.map(person => [person.id, person.full_name]));
  return c.json({
    data: rows.map(row => ({
      ...row,
      actor_name: row.actor_id
        ? (names.get(row.actor_id) ?? "Deleted account")
        : "System",
      target_name: row.target_id
        ? (names.get(row.target_id) ?? "Deleted account")
        : null,
    })),
  });
});

async function requireActiveAccount(c: AdministrationContext, id: string) {
  const profile = checked<{ id: string; archived_at: string | null } | null>(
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
  const supabase = c.get("supabase");
  let result: any = await supabase
    .from("profiles")
    .select("id,full_name,role,archived_at,must_change_password")
    .order("full_name");
  let legacy = false;
  if (isLegacySchemaError(result.error)) {
    legacy = true;
    result = await supabase
      .from("profiles")
      .select("id,full_name,role,archived_at")
      .order("full_name");
  }
  const profiles = (checked(result) ?? []) as Array<{
    id: string;
    full_name: string;
    role: string;
    archived_at: string | null;
    must_change_password?: boolean;
  }>;
  const authUsers = await listAuthUsers(adminClientOrThrow());
  const usersById = new Map(authUsers.map(user => [user.id, user]));

  return profiles.map(profile => {
    const user = usersById.get(profile.id);
    const passwordChangeRequired = legacy
      ? Boolean(user?.user_metadata?.force_password_change)
      : Boolean(profile.must_change_password);
    const accessState = profile.archived_at
      ? "archived"
      : passwordChangeRequired
        ? "password_change_required"
        : user?.last_sign_in_at
          ? "active"
          : user?.invited_at
            ? "invitation_pending"
            : "admin_provisioned_never_signed_in";
    return {
      ...profile,
      access_state: accessState,
      email: user?.email ?? null,
      google_linked_email: getGoogleLinkedEmail(user),
      last_sign_in_at: user?.last_sign_in_at ?? null,
      password_change_required: passwordChangeRequired,
    };
  });
}

function getGoogleLinkedEmail(user: User | undefined) {
  const identity = user?.identities?.find(
    candidate => candidate.provider === "google"
  );
  const email = identity?.identity_data?.email;
  return typeof email === "string" ? email : null;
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
  targetId: string,
  action: string
) {
  const result = await admin.from("admin_activity").insert({
    actor_id: actorId,
    target_id: targetId,
    entity: "auth.users",
    action,
  });
  if (result.error)
    console.error("Could not record credential administration activity", {
      action,
      error: result.error.message,
    });
}

async function recordSecurityControlActivity(
  admin: SupabaseClient,
  actorId: string,
  action: "REPORTS_ENABLED" | "REPORTS_DISABLED"
) {
  const result = await admin.from("admin_activity").insert({
    actor_id: actorId,
    entity: "security_controls",
    action,
  });
  if (result.error)
    console.error("Could not record reporting-control activity", {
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
            state: p.state,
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
            state: p.state,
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
    const period = checked<{ id: string; is_active: boolean } | null>(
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

    const savedRule = checked<{ id: string }>(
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
