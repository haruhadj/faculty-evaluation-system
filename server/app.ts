import { zValidator } from "@hono/zod-validator";
import {
  categorySchema,
  createFacultySchema,
  createStudentSchema,
  criterionSchema,
  facultyListQuerySchema,
  listQuerySchema,
  profileUpdateSchema,
  passwordSchema,
  submitEvaluationSchema,
  studentListQuerySchema,
  updateFacultySchema,
  updateStudentSchema,
  updateCriterionSchema,
  resourceIdSchema,
  resetSubmissionSchema,
} from "@shared/schemas";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Hono, type MiddlewareHandler } from "hono";
import { administration } from "./administration";
import { deleteAccount } from "./account-deletion";
import { changePassword } from "./passwords";
import { readAllRows } from "./pagination";
import { authorizeTransaction, getDb, lockActivePeriod } from "./db";
import { sql } from "drizzle-orm";
import {
  performanceCsv,
  performancePdf,
  type PerformanceRow,
} from "./report-export";
import { HTTPException } from "hono/http-exception";
import {
  adminClientOrThrow,
  registerAuthentication,
  requireRole,
  unwrap,
  type ApiEnvironment,
} from "./http";
import { isLegacySchemaError } from "./schema-compat";

import {
  generateRecoveryCode,
  hashRecoveryCode,
  registerRoster,
} from "./roster";

export const api = new Hono<ApiEnvironment>();

api.get("/health", c =>
  c.json({ ok: true, service: "faculty-evaluation-api" })
);

registerAuthentication(api);
registerRoster(api);

api.get("/auth/me", c =>
  c.json({
    user: { id: c.get("user").id, email: c.get("user").email },
    profile: c.get("profile"),
    password_change_required: Boolean(c.get("profile").must_change_password),
    google_identity: getGoogleIdentity(c.get("user")),
  })
);
api.patch("/auth/password", zValidator("json", passwordSchema), async c => {
  const admin = adminClientOrThrow();
  const id = c.get("user").id;
  const password = c.req.valid("json").password;
  let recoveryCode: string | undefined;
  let recoveryCodeHash: string | undefined;
  const profile = c.get("profile");
  const needsPasswordSetup =
    profile.role === "student" && profile.must_change_password;
  if (needsPasswordSetup) {
    const { data: student, error } = await admin
      .from("students")
      .select("student_number")
      .eq("id", id)
      .maybeSingle();
    if (error)
      throw new HTTPException(503, {
        message: "Could not check your student ID. Try again.",
      });
    if (
      student &&
      password.toLowerCase() === student.student_number.toLowerCase()
    )
      throw new HTTPException(400, {
        message: "Choose a password different from your student ID.",
      });
  }

  if (profile.role === "student" || profile.role === "faculty") {
    const db = getDb();
    if (!db)
      throw new HTTPException(503, {
        message: "Recovery code storage is unavailable. Try again.",
      });
    const [rosterAccount] =
      await db.execute(sql`select r.user_id,r.recovery_code_hash
        from public.roster_credentials r
        join public.profiles p on p.id=r.user_id
        where p.id=${id} and p.roster_managed and p.role in ('student','faculty')`);
    if (
      rosterAccount &&
      (needsPasswordSetup || !rosterAccount.recovery_code_hash)
    ) {
      recoveryCode = generateRecoveryCode();
      recoveryCodeHash = hashRecoveryCode(id, recoveryCode);
    }
  }
  await changePassword(admin, id, password, recoveryCodeHash);
  c.header("Cache-Control", "no-store");
  return c.json({
    success: true,
    sign_out_required: true,
    ...(recoveryCode ? { recovery_code: recoveryCode } : {}),
  });
});
api.put("/auth/identity-state", async c => {
  const googleIdentity = getGoogleIdentity(c.get("user"));
  const admin = adminClientOrThrow();
  const userId = c.get("user").id;
  const existing = await admin
    .from("auth_provider_states")
    .select("google_email")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing.error)
    throw new HTTPException(503, {
      message: "Connected-account status could not be saved. Try again.",
    });

  const previousEmail = existing.data?.google_email ?? null;
  const currentEmail = googleIdentity?.email ?? null;
  if (previousEmail !== currentEmail) {
    if (currentEmail) {
      const saved = await admin.from("auth_provider_states").upsert({
        user_id: userId,
        google_email: currentEmail,
        updated_at: new Date().toISOString(),
      });
      if (saved.error)
        throw new HTTPException(503, {
          message: "Connected-account status could not be saved. Try again.",
        });
      await recordAccountEvent(admin, userId, userId, "GOOGLE_LINKED");
    } else if (previousEmail) {
      const removed = await admin
        .from("auth_provider_states")
        .delete()
        .eq("user_id", userId);
      if (removed.error)
        throw new HTTPException(503, {
          message: "Connected-account status could not be saved. Try again.",
        });
      await recordAccountEvent(admin, userId, userId, "GOOGLE_UNLINKED");
    }
  }

  return c.json({ google_identity: googleIdentity });
});
api.route("/admin", administration);
api.post(
  "/admin/create-administrator",
  requireRole("admin"),
  zValidator("json", createFacultySchema.pick({ fullName: true, email: true })),
  async c => invitePerson(c, "admin", c.req.valid("json"), {})
);
api.post(
  "/admin/accounts/:id/invitation",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  async c => {
    const admin = adminClientOrThrow();
    const profile = unwrap<{ id: string; archived_at: string | null } | null>(
      await admin
        .from("profiles")
        .select("id,archived_at")
        .eq("id", c.req.valid("param").id)
        .maybeSingle()
    );
    if (!profile || profile.archived_at)
      throw new HTTPException(400, {
        message: "An active configured account is required",
      });
    const account = await admin.auth.admin.getUserById(profile.id);
    if (account.error || !account.data.user?.email)
      throw new HTTPException(400, {
        message: "Account email could not be found",
      });
    if (account.data.user.email.endsWith("@accounts.invalid"))
      throw new HTTPException(400, {
        message: "Issue a setup code for this account",
      });
    if (account.data.user.last_sign_in_at)
      throw new HTTPException(409, {
        message:
          "This account has already signed in. Use password recovery instead.",
      });
    const invitation = await admin.auth.admin.inviteUserByEmail(
      account.data.user.email
    );
    if (invitation.error)
      throw new HTTPException(400, { message: invitation.error.message });
    await recordAccountEvent(
      admin,
      c.get("user").id,
      profile.id,
      "INVITATION_RESENT"
    );
    return c.json({ sent: true });
  }
);

api.patch("/auth/profile", zValidator("json", profileUpdateSchema), async c => {
  const input = c.req.valid("json");
  const { data, error } = await c
    .get("supabase")
    .from("profiles")
    .update({ full_name: input.fullName })
    .eq("id", c.get("user").id)
    .select("id, full_name, role")
    .single();
  const profile = unwrap({ data, error });
  return c.json({ profile });
});

api.get("/faculty", zValidator("query", facultyListQuerySchema), listFaculty);
api.get("/faculty/departments", requireRole("admin"), async c => {
  const rows =
    unwrap(
      await c
        .get("supabase")
        .from("faculty")
        .select("department")
        .order("department")
    ) ?? [];
  return c.json({ data: [...new Set(rows.map(row => row.department))] });
});
api.post(
  "/faculty",
  requireRole("admin"),
  zValidator("json", createFacultySchema),
  createFaculty
);
api.patch(
  "/faculty/:id",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  zValidator("json", updateFacultySchema),
  updateFaculty
);
api.delete(
  "/faculty/:id",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  deletePerson
);

api.get(
  "/students",
  requireRole("admin"),
  zValidator("query", studentListQuerySchema),
  listStudents
);
api.get("/students/courses", requireRole("admin"), async c => {
  const rows =
    unwrap(
      await c.get("supabase").from("students").select("course").order("course")
    ) ?? [];
  return c.json({
    data: [...new Set(rows.map(row => row.course))],
  });
});
api.post(
  "/students",
  requireRole("admin"),
  zValidator("json", createStudentSchema),
  createStudent
);
api.patch(
  "/students/:id",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  zValidator("json", updateStudentSchema),
  updateStudent
);

api.get("/criteria/categories", listCategories);
api.post(
  "/criteria/categories",
  requireRole("admin"),
  zValidator("json", categorySchema),
  createCategory
);
api.get("/criteria", listCriteria);
api.patch(
  "/criteria/categories/:id",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  zValidator("json", categorySchema),
  updateCategory
);
api.post(
  "/criteria",
  requireRole("admin"),
  zValidator("json", criterionSchema),
  createCriterion
);
api.patch(
  "/criteria/:id",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  zValidator("json", updateCriterionSchema),
  updateCriterion
);

api.get("/evaluation-periods", listEvaluationPeriods);

api.get("/evaluations/pending", requireRole("student"), listPendingEvaluations);
api.post(
  "/evaluations",
  requireRole("student"),
  zValidator("json", submitEvaluationSchema),
  submitEvaluation
);
api.get("/evaluations/mine", requireRole("student"), listMyEvaluations);
api.get(
  "/evaluations/monitor",
  requireRole("admin"),
  zValidator("query", listQuerySchema),
  evaluationMonitor
);
api.post(
  "/evaluations/:id/reset",
  requireRole("admin"),
  zValidator("param", resourceIdSchema),
  zValidator("json", resetSubmissionSchema),
  resetEvaluation
);
api.get(
  "/evaluations/faculty/:facultyId/summary",
  requireRole("faculty", "admin"),
  requireReportsEnabled,
  facultySummary
);

api.get(
  "/reports/faculty-performance",
  requireRole("admin"),
  requireReportsEnabled,
  zValidator("query", listQuerySchema),
  facultyPerformanceReport
);
api.get(
  "/reports/faculty-performance/export",
  requireRole("admin"),
  requireReportsEnabled,
  zValidator("query", listQuerySchema),
  exportFacultyPerformance
);
api.get(
  "/reports/overview",
  requireRole("admin"),
  requireReportsEnabled,
  reportOverview
);
api.get("/dashboard/admin-stats", requireRole("admin"), adminStats);
api.get(
  "/dashboard/admin-overview",
  requireRole("admin"),
  requireReportsEnabled,
  adminDashboardOverview
);
api.get(
  "/dashboard/faculty-overview",
  requireRole("faculty"),
  requireReportsEnabled,
  safeFacultyDashboardOverview
);

api.onError((error, c) => {
  if (error instanceof HTTPException)
    return c.json({ message: error.message }, error.status);
  console.error(error);
  return c.json({ message: "The request could not be completed" }, 500);
});

async function requireReportsEnabled(
  c: Parameters<MiddlewareHandler<ApiEnvironment>>[0],
  next: Parameters<MiddlewareHandler<ApiEnvironment>>[1]
) {
  const state = await c.get("supabase").rpc("reports_enabled");
  if (state.error || state.data !== true)
    throw new HTTPException(503, {
      message: "Reports are temporarily unavailable",
    });
  await next();
}

async function findAuthUserByEmail(admin: SupabaseClient, email: string) {
  const normalizedEmail = email.toLowerCase();
  for (let page = 1; ; page += 1) {
    const result = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (result.error)
      throw new HTTPException(503, {
        message: "Account lookup is temporarily unavailable. Try again.",
      });
    const user = result.data.users.find(
      candidate => candidate.email?.toLowerCase() === normalizedEmail
    );
    if (user) return user;
    if (result.data.users.length < 1000) return null;
  }
}

async function recordAccountEvent(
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
    console.error("Could not record account activity", {
      action,
      error: result.error.message,
    });
}

function getGoogleIdentity(user: {
  identities?: Array<{
    provider?: string;
    identity_data?: { email?: unknown };
  }> | null;
}) {
  const googleIdentity = user.identities?.find(
    identity => identity.provider === "google"
  );
  const email = googleIdentity?.identity_data?.email;
  return googleIdentity
    ? {
        provider: "google" as const,
        email: typeof email === "string" ? email : null,
      }
    : null;
}

async function listFaculty(c: any) {
  const { search, department, status, page, pageSize } = c.req.valid("query");
  const buildQuery = (rosterFields: boolean) => {
    let query = c
      .get("supabase")
      .from("faculty")
      .select(
        `id, employee_number, department, position, programs, profile:profiles!inner(full_name,archived_at${rosterFields ? ",activation_pending,roster_managed,session_version" : ""}),name_match:profiles()`,
        { count: "exact" }
      )
      .order("department")
      .order("employee_number");
    if (department) query = query.eq("department", department);
    if (status === "active") query = query.is("profile.archived_at", null);
    if (status === "archived")
      query = query.not("profile.archived_at", "is", null);
    if (search) {
      const pattern = `%${search}%`;
      query = query
        .ilike("name_match.full_name", pattern)
        .or(
          `employee_number.ilike.${JSON.stringify(pattern)},department.ilike.${JSON.stringify(pattern)},name_match.not.is.null`
        );
    }
    return query.range((page - 1) * pageSize, page * pageSize - 1);
  };
  let result = await buildQuery(true);
  if (isLegacySchemaError(result.error)) result = await buildQuery(false);
  const data = unwrap(result) ?? [];
  return c.json({
    data,
    pagination: {
      page,
      pageSize,
      total: result.count ?? 0,
      totalPages: Math.max(1, Math.ceil((result.count ?? 0) / pageSize)),
    },
  });
}

async function createFaculty(c: any) {
  const input = c.req.valid("json");
  return invitePerson(c, "faculty", input, {
    employee_number: input.employeeNumber,
    department: input.department,
    position: input.position,
    programs: input.programs,
  });
}

async function createStudent(c: any) {
  const input = c.req.valid("json");
  return invitePerson(c, "student", input, {
    student_number: input.studentNumber,
    course: input.course,
    year_level: input.yearLevel,
  });
}

async function invitePerson(
  c: any,
  role: "faculty" | "student" | "admin",
  input: { email: string; fullName: string; password?: string },
  record: Record<string, unknown>
) {
  const admin = adminClientOrThrow();
  const table = role === "student" ? "students" : "faculty";
  const numberColumn =
    role === "student" ? "student_number" : "employee_number";
  const existingRecord =
    role === "admin"
      ? { data: null, error: null }
      : await admin
          .from(table)
          .select("id")
          .eq(numberColumn, record[numberColumn])
          .maybeSingle();
  if (existingRecord.error)
    throw new HTTPException(503, {
      message: "Could not check existing records. Try again.",
    });
  if (existingRecord.data)
    throw new HTTPException(409, {
      message: `This ${role === "student" ? "student" : "employee"} number already exists`,
    });
  const existingUser = await findAuthUserByEmail(admin, input.email.trim());
  if (existingUser)
    throw new HTTPException(409, {
      message: "An account with this email already exists",
    });
  const provisioned = input.password
    ? await admin.auth.admin.createUser({
        email: input.email,
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName, role },
      })
    : await admin.auth.admin.inviteUserByEmail(input.email, {
        data: { full_name: input.fullName, role },
      });
  if (provisioned.error || !provisioned.data.user)
    throw new HTTPException(400, {
      message:
        provisioned.error?.message ?? `Could not create the ${role} account`,
    });
  const id = provisioned.data.user.id;
  const profile = await admin.from("profiles").insert({
    id,
    full_name: input.fullName,
    role,
    must_change_password: false,
  });
  if (profile.error) {
    await admin.auth.admin.deleteUser(id);
    throw new HTTPException(400, { message: profile.error.message });
  }
  if (role === "admin") {
    if (!input.password)
      await recordAccountEvent(admin, c.get("user").id, id, "INVITATION_SENT");
    return c.json({ data: { id } }, 201);
  }
  const inserted = await admin
    .from(table)
    .insert({ id, ...record })
    .select()
    .single();
  if (inserted.error) {
    await admin.auth.admin.deleteUser(id);
    throw new HTTPException(400, { message: inserted.error.message });
  }
  if (!input.password)
    await recordAccountEvent(admin, c.get("user").id, id, "INVITATION_SENT");
  return c.json({ data: inserted.data }, 201);
}

async function updateFaculty(c: any) {
  return updatePerson(c, "faculty");
}

async function updatePerson(c: any, kind: "faculty" | "students") {
  const input = c.req.valid("json");
  const id = c.req.param("id");
  const db = getDb();
  if (!db)
    throw new HTTPException(503, { message: "Record storage is unavailable" });
  try {
    const data = await db.transaction(async tx => {
      await authorizeTransaction(tx, c.get("profile"));
      const rows =
        kind === "faculty"
          ? await tx.execute(
              sql`update public.faculty set employee_number=coalesce(${input.employeeNumber ?? null},employee_number), department=coalesce(${input.department ?? null},department), position=coalesce(${input.position ?? null},position), programs=case when ${input.programs !== undefined} then array(select jsonb_array_elements_text(${JSON.stringify(input.programs ?? [])}::jsonb)) else programs end where id=${id}::uuid returning *`
            )
          : await tx.execute(
              sql`update public.students set student_number=coalesce(${input.studentNumber ?? null},student_number), course=coalesce(${input.course ?? null},course), year_level=coalesce(${input.yearLevel ?? null}::smallint,year_level) where id=${id}::uuid returning *`
            );
      if (!rows.length)
        throw new HTTPException(404, { message: "Record not found" });
      if (input.fullName)
        await tx.execute(
          sql`update public.profiles set full_name=${input.fullName} where id=${id}::uuid`
        );
      return rows[0];
    });
    return c.json({ data });
  } catch (error) {
    if (error instanceof HTTPException) throw error;
    const code = (error as { cause?: { code?: string } }).cause?.code;
    throw new HTTPException(code === "23505" ? 409 : 400, {
      message:
        code === "23505"
          ? "That student or employee number already exists"
          : "The record could not be updated. No changes were saved.",
    });
  }
}

async function deletePerson(c: any) {
  const supabase = c.get("supabase");
  const person = unwrap<any>(
    await supabase
      .from("faculty")
      .select("id")
      .eq("id", c.req.param("id"))
      .maybeSingle()
  );
  if (!person)
    throw new HTTPException(404, { message: "Faculty record not found" });
  await deleteAccount(supabase, adminClientOrThrow(), person.id);
  return c.body(null, 204);
}

async function listStudents(c: any) {
  const { search, course, yearLevel, status, page, pageSize } =
    c.req.valid("query");
  const buildQuery = (rosterFields: boolean) => {
    let query = c
      .get("supabase")
      .from("students")
      .select(
        `id, student_number, course, year_level, profile:profiles!inner(full_name,archived_at${rosterFields ? ",activation_pending,roster_managed,session_version" : ""}),name_match:profiles()`,
        { count: "exact" }
      );
    if (search) {
      const pattern = `%${search}%`;
      query = query
        .ilike("name_match.full_name", pattern)
        .or(
          `student_number.ilike.${JSON.stringify(pattern)},course.ilike.${JSON.stringify(pattern)},name_match.not.is.null`
        );
    }
    if (course) query = query.eq("course", course);
    if (yearLevel) query = query.eq("year_level", yearLevel);
    if (status === "active") query = query.is("profile.archived_at", null);
    if (status === "archived")
      query = query.not("profile.archived_at", "is", null);
    return query
      .order("student_number")
      .range((page - 1) * pageSize, page * pageSize - 1);
  };
  let result = await buildQuery(true);
  if (isLegacySchemaError(result.error)) result = await buildQuery(false);
  const total = result.count ?? 0;
  return c.json({
    data: unwrap(result),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}

async function updateStudent(c: any) {
  return updatePerson(c, "students");
}

async function listCategories(c: any) {
  return c.json({
    data: unwrap(
      await c
        .get("supabase")
        .from("criteria_categories")
        .select("*")
        .order("order_index")
    ),
  });
}

async function listEvaluationPeriods(c: any) {
  const supabase = c.get("supabase");
  let result = await supabase
    .from("evaluation_periods")
    .select("id, school_year, semester, state, is_active, due_at, opened_at")
    .order("is_active", { ascending: false });
  if (isLegacySchemaError(result.error)) {
    result = await supabase
      .from("evaluation_periods")
      .select("id, school_year, semester, is_active, due_at, opened_at")
      .order("is_active", { ascending: false });
    if (!result.error) {
      result.data = result.data.map((period: any) => ({
        ...period,
        state: period.is_active
          ? "open"
          : period.opened_at
            ? "closed"
            : "draft",
      }));
    }
  }
  const data = unwrap(result);
  return c.json({ data });
}

async function createCategory(c: any) {
  const input = c.req.valid("json");
  const data = unwrap(
    await c
      .get("supabase")
      .from("criteria_categories")
      .insert({ name: input.name, order_index: input.orderIndex })
      .select()
      .single()
  );
  return c.json({ data }, 201);
}

async function listCriteria(c: any) {
  if (c.get("profile").role === "student") {
    const supabase = c.get("supabase");
    const period = unwrap<any>(
      await supabase
        .from("evaluation_periods")
        .select("id")
        .eq("is_active", true)
        .maybeSingle()
    );
    if (!period) return c.json({ data: [] });
    const questions = unwrap<any[]>(
      await supabase
        .from("period_questions")
        .select("*")
        .eq("period_id", period.id)
        .order("category_order")
    );
    const groups = new Map<
      string,
      { id: string; name: string; criteria: unknown[] }
    >();
    for (const q of questions) {
      if (!groups.has(q.category_id))
        groups.set(q.category_id, {
          id: q.category_id,
          name: q.category_name,
          criteria: [],
        });
      groups.get(q.category_id)!.criteria.push({
        id: q.criteria_id,
        description: q.description,
        weight: q.weight,
        is_active: true,
      });
    }
    return c.json({ data: [...groups.values()] });
  }
  const data = unwrap(
    await c
      .get("supabase")
      .from("criteria_categories")
      .select(
        "id, name, order_index, criteria(id, description, weight, is_active)"
      )
      .order("order_index")
  );
  return c.json({ data });
}

async function updateCategory(c: any) {
  const input = c.req.valid("json");
  const supabase = c.get("supabase");
  const data = unwrap(
    await supabase
      .from("criteria_categories")
      .update({ name: input.name, order_index: input.orderIndex })
      .eq("id", c.req.param("id"))
      .select()
      .single()
  );
  return c.json({ data });
}

async function createCriterion(c: any) {
  const input = c.req.valid("json");
  const data = unwrap(
    await c
      .get("supabase")
      .from("criteria")
      .insert({
        category_id: input.categoryId,
        description: input.description,
        weight: input.weight,
        is_active: input.isActive ?? true,
      })
      .select()
      .single()
  );
  return c.json({ data }, 201);
}

async function updateCriterion(c: any) {
  const input = c.req.valid("json");
  const patch = {
    ...(input.categoryId && { category_id: input.categoryId }),
    ...(input.description && { description: input.description }),
    ...(input.weight && { weight: input.weight }),
    ...(input.isActive !== undefined && { is_active: input.isActive }),
  };
  const data = unwrap(
    await c
      .get("supabase")
      .from("criteria")
      .update(patch)
      .eq("id", c.req.param("id"))
      .select()
      .single()
  );
  return c.json({ data });
}

async function listPendingEvaluations(c: any) {
  const supabase = c.get("supabase");
  const studentId = c.get("user").id;
  const assignments = unwrap<any[]>(
    await supabase
      .from("faculty_assignments")
      .select(
        "faculty_id, course_code, faculty:faculty!inner(id, department, position, profile:profiles!inner(full_name,archived_at)), period:evaluation_periods!inner(id, school_year, semester, is_active, opened_at, due_at)"
      )
      .eq("student_id", studentId)
      .eq("period.is_active", true)
  );
  const submitted = unwrap<Array<{ faculty_id: string; period_id: string }>>(
    await supabase
      .from("evaluation_forms")
      .select("faculty_id, period_id")
      .eq("student_id", studentId)
  );
  const completed = new Set(
    submitted.map(row => `${row.faculty_id}:${row.period_id}`)
  );
  return c.json({
    data: assignments.filter(
      (row: { faculty_id: string; period: { id: string } }) =>
        !completed.has(`${row.faculty_id}:${row.period.id}`) &&
        !(row as any).faculty?.profile?.archived_at
    ),
  });
}

async function submitEvaluation(c: any) {
  const input = c.req.valid("json");
  const db = getDb();
  if (!db)
    throw new HTTPException(503, {
      message: "Evaluation storage is unavailable",
    });
  try {
    const data = await db.transaction(async tx => {
      const activePeriodId = await lockActivePeriod(tx);
      if (activePeriodId !== input.periodId) {
        throw new HTTPException(409, {
          message:
            "The evaluation period changed. Return to your overview and start again.",
        });
      }
      await authorizeTransaction(tx, c.get("profile"));
      const rows = await tx.execute(
        sql`select public.submit_evaluation(${input.facultyId}::uuid, ${JSON.stringify(input.scores)}::text::jsonb, ${input.overallComment ?? null}) as id`
      );
      return rows[0].id;
    });
    return c.json({ data }, 201);
  } catch (cause) {
    if (cause instanceof HTTPException) throw cause;
    const error = cause as { cause?: { message?: string }; message?: string };
    const message = error.cause?.message ?? "Evaluation could not be submitted";
    throw new HTTPException(/already.*evaluated/i.test(message) ? 409 : 400, {
      message,
    });
  }
}

async function listMyEvaluations(c: any) {
  const data = unwrap(
    await c
      .get("supabase")
      .from("evaluation_forms")
      .select(
        "id, submitted_at, faculty:faculty!inner(department, position, profile:profiles!inner(full_name)), period:evaluation_periods!inner(school_year, semester, is_active, opened_at, due_at)"
      )
      .eq("student_id", c.get("user").id)
      .order("submitted_at", { ascending: false })
  );
  return c.json({ data });
}

async function evaluationMonitor(c: any) {
  const supabase = adminClientOrThrow();
  const periodId = c.req.valid("query").periodId;
  let periodQuery = supabase
    .from("evaluation_periods")
    .select("id, school_year, semester, opened_at, due_at");
  periodQuery = periodId
    ? periodQuery.eq("id", periodId)
    : periodQuery.eq("is_active", true);
  const activePeriod = unwrap(await periodQuery.maybeSingle()) as {
    id: string;
    school_year: string;
    semester: string;
    opened_at: string | null;
    due_at: string | null;
  } | null;
  if (!activePeriod)
    return c.json({ data: { activePeriod: null, assignments: [] } });

  const [assignmentsResult, formsResult] = await Promise.all([
    readAllRows((from, to) =>
      supabase
        .from("faculty_assignments")
        .select(
          "faculty_id, student_id, course_code, faculty:faculty!inner(department, position, profile:profiles!inner(full_name)), student:students!inner(student_number, course, year_level, profile:profiles!inner(full_name))"
        )
        .eq("period_id", activePeriod.id)
        .order("faculty_id")
        .order("student_id")
        .range(from, to)
    ),
    readAllRows((from, to) =>
      supabase
        .from("evaluation_forms")
        .select("id, faculty_id, student_id, submitted_at")
        .eq("period_id", activePeriod.id)
        .order("id")
        .range(from, to)
    ),
  ]);
  if (assignmentsResult.error || formsResult.error) {
    throw new HTTPException(400, {
      message:
        assignmentsResult.error?.message ??
        formsResult.error?.message ??
        "Could not load evaluation assignments",
    });
  }
  const completedAssignments = new Set(
    formsResult.data.map((row: any) => `${row.faculty_id}:${row.student_id}`)
  );
  const formsByAssignment = new Map<
    string,
    { id: string; submitted_at: string }
  >(
    formsResult.data.map(
      (row: any) =>
        [`${row.faculty_id}:${row.student_id}`, row] as [
          string,
          { id: string; submitted_at: string },
        ]
    )
  );
  const due = activePeriod.due_at ? Date.parse(activePeriod.due_at) : null;
  const assignments = assignmentsResult.data.map((assignment: any) => {
    const assignmentKey = `${assignment.faculty_id}:${assignment.student_id}`;
    const form = formsByAssignment.get(assignmentKey);
    return {
      ...assignment,
      formId: form?.id ?? null,
      submittedAt: form?.submitted_at ?? null,
      status: getEvaluationStatus(form, due),
      isSubmitted: completedAssignments.has(assignmentKey),
    };
  });
  return c.json({ data: { activePeriod, assignments } });
}

function getEvaluationStatus(
  form: { submitted_at: string } | undefined,
  dueAt: number | null
) {
  if (form) {
    return dueAt && Date.parse(form.submitted_at) > dueAt
      ? "Submitted late"
      : "Submitted";
  }
  return dueAt && Date.now() > dueAt ? "Overdue" : "Pending";
}

async function resetEvaluation(c: any) {
  const db = getDb();
  if (!db)
    throw new HTTPException(503, {
      message: "Evaluation storage is unavailable",
    });

  try {
    await db.transaction(async tx => {
      await authorizeTransaction(tx, c.get("profile"));
      await tx.execute(
        sql`select public.admin_reset_evaluation(${c.req.valid("param").id}::uuid, ${c.req.valid("json").reason_category})`
      );
    });
  } catch (cause) {
    const error = cause as { cause?: { message?: string }; message?: string };
    const message = error.cause?.message ?? "Evaluation could not be removed";
    throw new HTTPException(/not found/i.test(message) ? 404 : 400, {
      message,
    });
  }

  return c.body(null, 204);
}

async function facultySummary(c: any) {
  const facultyId = c.req.param("facultyId");
  const profile = c.get("profile");
  if (profile.role === "faculty" && profile.id !== facultyId)
    throw new HTTPException(403, {
      message: "Faculty members can only view their own results",
    });
  const supabase = adminClientOrThrow();
  const periodId = c.req.query("periodId");
  const summary = unwrap<Record<string, unknown>>(
    await c.get("supabase").rpc("faculty_evaluation_summary", {
      p_faculty_id: facultyId,
      p_period_id: periodId || null,
    })
  );
  if (summary.availability !== "available") {
    return c.json({
      data: {
        ...summary,
        responseDistribution: [],
        criterionDistribution: [],
        criterionHistory: [],
      },
    });
  }
  const releasedPeriods = await getReleasedPeriodIds(supabase, facultyId);
  const allowedPeriods = periodId
    ? releasedPeriods.includes(periodId)
      ? [periodId]
      : []
    : releasedPeriods;
  if (allowedPeriods.length === 0)
    return c.json({
      data: {
        ...summary,
        responseDistribution: [],
        criterionDistribution: [],
        criterionHistory: [],
      },
    });
  const scoreQuery = supabase
    .from("evaluation_scores")
    .select(
      "criteria_id, rating, form:evaluation_forms!inner(faculty_id, period_id)"
    )
    .eq("form.faculty_id", facultyId)
    .order("id");
  scoreQuery.in("form.period_id", allowedPeriods);

  const historyQuery = supabase
    .from("evaluation_scores")
    .select(
      "criteria_id, rating, form:evaluation_forms!inner(faculty_id, period_id)"
    )
    .eq("form.faculty_id", facultyId)
    .order("id");
  historyQuery.in("form.period_id", releasedPeriods);

  const [scoreResult, historyResult, historyQuestions] = await Promise.all([
    readAllRows((from, to) => scoreQuery.range(from, to)),
    readAllRows((from, to) => historyQuery.range(from, to)),
    readAllRows((from, to) =>
      supabase
        .from("period_questions")
        .select("period_id,criteria_id,description")
        .in("period_id", releasedPeriods)
        .order("period_id")
        .order("criteria_id")
        .range(from, to)
    ),
  ]);
  const scores =
    unwrap<Array<{ criteria_id: string; rating: number | string }>>(
      scoreResult
    );
  const historyScores = unwrap<
    Array<{
      criteria_id: string;
      rating: number | string;
      form: { period_id: string } | Array<{ period_id: string }> | null;
    }>
  >(historyResult);
  const historyDescriptions = new Map(
    historyQuestions.data.map(question => [
      `${question.criteria_id}:${question.period_id}`,
      question.description,
    ])
  );
  const ratingCounts = new Map([1, 2, 3, 4].map(rating => [rating, 0]));
  const criterionRatingCounts = new Map<string, Map<number, number>>();

  scores.forEach(row => {
    const rating = Number(row.rating);
    if (ratingCounts.has(rating)) {
      ratingCounts.set(rating, (ratingCounts.get(rating) ?? 0) + 1);
    }

    const criterionCounts =
      criterionRatingCounts.get(row.criteria_id) ?? new Map();
    criterionCounts.set(rating, (criterionCounts.get(rating) ?? 0) + 1);
    criterionRatingCounts.set(row.criteria_id, criterionCounts);
  });

  const criterionHistoryTotals = new Map<
    string,
    {
      criterionId: string;
      description: string;
      periodId: string;
      total: number;
      count: number;
    }
  >();
  historyScores.forEach(row => {
    const form = Array.isArray(row.form) ? row.form[0] : row.form;
    if (!form) return;

    const key = `${row.criteria_id}:${form.period_id}`;
    const current = criterionHistoryTotals.get(key) ?? {
      criterionId: row.criteria_id,
      description: historyDescriptions.get(key) ?? "Archived question",
      periodId: form.period_id,
      total: 0,
      count: 0,
    };
    current.total += Number(row.rating);
    current.count += 1;
    criterionHistoryTotals.set(key, current);
  });

  return c.json({
    data: {
      ...summary,
      responseDistribution: Array.from(ratingCounts.entries()).map(
        ([rating, count]) => ({ rating, count })
      ),
      criterionDistribution: Array.from(
        criterionRatingCounts.entries()
      ).flatMap(([criterionId, counts]) =>
        Array.from(counts.entries()).map(([rating, count]) => ({
          criterionId,
          rating,
          count,
        }))
      ),
      criterionHistory: Array.from(criterionHistoryTotals.values()).map(
        ({
          criterionId,
          description,
          periodId: historyPeriodId,
          total,
          count,
        }) => ({
          criterionId,
          description,
          periodId: historyPeriodId,
          score: Number((total / count).toFixed(2)),
        })
      ),
    },
  });
}

async function facultyPerformanceReport(c: any) {
  const { department, periodId } = c.req.valid("query");
  const admin = adminClientOrThrow();
  const releasedPeriods = await getReleasedPeriodIds(admin);
  const reportAvailability = await getReportAvailability(admin, periodId);
  if (!releasedPeriods.length)
    return c.json({
      data: [],
      availability: reportAvailability.availability,
      reportAvailability,
    });
  let query = admin
    .from("faculty_performance_summary")
    .select("*")
    .in("period_id", releasedPeriods)
    .gte("response_count", 3)
    .order("overall_score", { ascending: false })
    .order("faculty_id")
    .order("period_id");
  if (department) query = query.eq("department", department);
  if (periodId) query = query.eq("period_id", periodId);
  return c.json({
    data: unwrap(await readAllRows((from, to) => query.range(from, to))),
    availability: reportAvailability.availability,
    reportAvailability,
  });
}

type ReportAvailability = {
  periodState: "draft" | "open" | "frozen" | "closed" | null;
  availability: "period_open" | "below_threshold" | "available";
};

async function getReportAvailability(
  admin: SupabaseClient,
  periodId?: string
): Promise<ReportAvailability> {
  if (periodId) {
    const period = unwrap(
      await admin
        .from("evaluation_periods")
        .select("state")
        .eq("id", periodId)
        .maybeSingle()
    ) as { state: string } | null;
    const periodState = isPeriodState(period?.state) ? period.state : null;
    if (periodState !== "closed") {
      return { periodState, availability: "period_open" };
    }
    const qualifying = unwrap(
      await admin
        .from("faculty_performance_summary")
        .select("faculty_id")
        .eq("period_id", periodId)
        .gte("response_count", 3)
        .limit(1)
    ) as Array<{ faculty_id: string }>;
    return {
      periodState,
      availability: qualifying.length ? "available" : "below_threshold",
    };
  }

  const closedPeriods = await getReleasedPeriodIds(admin);
  if (!closedPeriods.length)
    return { periodState: null, availability: "below_threshold" };
  const qualifying = unwrap(
    await admin
      .from("faculty_performance_summary")
      .select("faculty_id")
      .in("period_id", closedPeriods)
      .gte("response_count", 3)
      .limit(1)
  ) as Array<{ faculty_id: string }>;
  return {
    periodState: null,
    availability: qualifying.length ? "available" : "below_threshold",
  };
}

function isPeriodState(
  state: string | undefined
): state is NonNullable<ReportAvailability["periodState"]> {
  return ["draft", "open", "frozen", "closed"].includes(state ?? "");
}

async function getReleasedPeriodIds(admin: SupabaseClient, facultyId?: string) {
  let periodResult = await admin
    .from("evaluation_periods")
    .select("id")
    .eq("state", "closed");
  if (isLegacySchemaError(periodResult.error)) {
    const legacyPeriods = await admin
      .from("evaluation_periods")
      .select("id, is_active, opened_at")
      .eq("is_active", false)
      .not("opened_at", "is", null);
    periodResult = {
      ...legacyPeriods,
      data: legacyPeriods.data?.map(period => ({ id: period.id })) ?? null,
    } as typeof periodResult;
  }
  const periods = unwrap(periodResult) as Array<{ id: string }>;
  const closedIds = periods.map(period => period.id);
  if (!facultyId || closedIds.length === 0) return closedIds;
  const performance = unwrap(
    await admin
      .from("faculty_performance_summary")
      .select("period_id")
      .eq("faculty_id", facultyId)
      .in("period_id", closedIds)
      .gte("response_count", 3)
  ) as Array<{ period_id: string }>;
  return performance.map(row => row.period_id);
}

async function exportFacultyPerformance(c: any) {
  const { department, periodId } = c.req.valid("query");
  const format = c.req.query("format") ?? "csv";
  if (!["csv", "pdf"].includes(format))
    throw new HTTPException(400, { message: "Choose CSV or PDF" });
  const admin = adminClientOrThrow();
  const releasedPeriods = await getReleasedPeriodIds(admin);
  let query = admin
    .from("faculty_performance_summary")
    .select("*")
    .in(
      "period_id",
      releasedPeriods.length
        ? releasedPeriods
        : ["00000000-0000-0000-0000-000000000000"]
    )
    .gte("response_count", 3)
    .order("overall_score", { ascending: false })
    .order("faculty_id")
    .order("period_id");
  if (department) query = query.eq("department", department);
  if (periodId) query = query.eq("period_id", periodId);
  const results = unwrap<PerformanceRow[]>(
    await readAllRows((from, to) => query.range(from, to))
  );
  c.header(
    "Content-Disposition",
    `attachment; filename=faculty-performance.${format}`
  );
  if (format === "pdf") {
    c.header("Content-Type", "application/pdf");
    return c.body(await performancePdf(results));
  }
  c.header("Content-Type", "text/csv; charset=utf-8");
  return c.body(performanceCsv(results));
}

async function reportOverview(c: any) {
  const supabase = adminClientOrThrow();
  let periodResult = await supabase
    .from("evaluation_periods")
    .select("id, school_year, semester")
    .eq("state", "closed")
    .order("opened_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isLegacySchemaError(periodResult.error)) {
    periodResult = await supabase
      .from("evaluation_periods")
      .select("id, school_year, semester")
      .eq("is_active", false)
      .not("opened_at", "is", null)
      .order("opened_at", { ascending: false })
      .limit(1)
      .maybeSingle();
  }
  const activePeriod = unwrap(periodResult) as {
    id: string;
    school_year: string;
    semester: string;
  } | null;
  if (!activePeriod) {
    const pendingPeriod = unwrap(
      await supabase
        .from("evaluation_periods")
        .select("id")
        .in("state", ["draft", "open", "frozen"])
        .limit(1)
    ) as Array<{ id: string }>;
    return c.json({
      data: {
        activePeriod: null,
        faculty: [],
        categoryScores: [],
        responseCount: 0,
        availability: pendingPeriod.length ? "period_open" : "below_threshold",
      },
      reportAvailability: {
        periodState: null,
        availability: pendingPeriod.length ? "period_open" : "below_threshold",
      },
    });
  }

  const [facultyResult, scoreResult, questionResult] = await Promise.all([
    readAllRows((from, to) =>
      supabase
        .from("faculty_performance_summary")
        .select(
          "faculty_id, faculty_name, department, position, response_count, overall_score, interpretation"
        )
        .eq("period_id", activePeriod.id)
        .gte("response_count", 3)
        .order("overall_score", { ascending: false })
        .order("faculty_id")
        .order("period_id")
        .range(from, to)
    ),
    readAllRows((from, to) =>
      supabase
        .from("evaluation_scores")
        .select(
          "criteria_id, rating, form:evaluation_forms!inner(period_id,faculty_id)"
        )
        .eq("form.period_id", activePeriod.id)
        .order("id")
        .range(from, to)
    ),
    readAllRows((from, to) =>
      supabase
        .from("period_questions")
        .select("criteria_id,category_name,weight")
        .eq("period_id", activePeriod.id)
        .order("criteria_id")
        .range(from, to)
    ),
  ]);
  if (facultyResult.error || scoreResult.error || questionResult.error) {
    throw new HTTPException(400, {
      message:
        facultyResult.error?.message ??
        scoreResult.error?.message ??
        questionResult.error?.message ??
        "Could not load report data",
    });
  }

  const categoryTotals = new Map<
    string,
    { weightedRatings: number; weights: number }
  >();
  const releasedFaculty = new Set(
    facultyResult.data.map(row => row.faculty_id)
  );
  const questionsById = new Map(
    questionResult.data.map(question => [question.criteria_id, question])
  );
  for (const row of scoreResult.data as any[]) {
    const form = Array.isArray(row.form) ? row.form[0] : row.form;
    if (!releasedFaculty.has(form?.faculty_id)) continue;
    const question = questionsById.get(row.criteria_id);
    if (!question) continue;
    const current = categoryTotals.get(question.category_name) ?? {
      weightedRatings: 0,
      weights: 0,
    };
    current.weightedRatings += Number(row.rating) * Number(question.weight);
    current.weights += Number(question.weight);
    categoryTotals.set(question.category_name, current);
  }
  const categoryScores = Array.from(categoryTotals.entries())
    .map(([name, totals]) => ({
      name,
      score: Number((totals.weightedRatings / totals.weights).toFixed(2)),
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
  const faculty = facultyResult.data as Array<{
    response_count: number | string;
  }>;
  return c.json({
    data: {
      activePeriod,
      faculty: facultyResult.data,
      categoryScores,
      responseCount: faculty.reduce(
        (total, row) => total + Number(row.response_count),
        0
      ),
      availability: faculty.length ? "available" : "below_threshold",
    },
    reportAvailability: {
      periodState: "closed",
      availability: faculty.length ? "available" : "below_threshold",
    },
  });
}

async function adminStats(c: any) {
  const supabase = adminClientOrThrow();
  const [faculty, students, evaluations] = await Promise.all([
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "faculty")
      .is("archived_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student")
      .is("archived_at", null),
    supabase
      .from("evaluation_forms")
      .select("id", { count: "exact", head: true }),
  ]);
  if (faculty.error || students.error || evaluations.error)
    throw new HTTPException(400, {
      message:
        faculty.error?.message ??
        students.error?.message ??
        evaluations.error?.message,
    });
  return c.json({
    data: {
      faculty: faculty.count ?? 0,
      students: students.count ?? 0,
      evaluations: evaluations.count ?? 0,
    },
  });
}

async function adminDashboardOverview(c: any) {
  const supabase = adminClientOrThrow();
  const [faculty, students, activePeriodResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "faculty")
      .is("archived_at", null),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "student")
      .is("archived_at", null),
    supabase
      .from("evaluation_periods")
      .select("id, school_year, semester")
      .eq("is_active", true)
      .maybeSingle(),
  ]);
  if (faculty.error || students.error || activePeriodResult.error) {
    throw new HTTPException(400, {
      message:
        faculty.error?.message ??
        students.error?.message ??
        activePeriodResult.error?.message ??
        "Could not load dashboard data",
    });
  }

  const activePeriod = activePeriodResult.data;
  if (!activePeriod) {
    return c.json({
      data: {
        facultyCount: faculty.count ?? 0,
        studentCount: students.count ?? 0,
        activePeriod: null,
        expectedEvaluations: 0,
        submittedEvaluations: 0,
        completionRate: 0,
        overallAverage: null,
        departments: [],
        facultyProgress: [],
      },
    });
  }

  const [assignmentsResult, formsResult] = await Promise.all([
    readAllRows((from, to) =>
      supabase
        .from("faculty_assignments")
        .select(
          "faculty_id, student_id, faculty:faculty!inner(department, profile:profiles!inner(full_name))"
        )
        .eq("period_id", activePeriod.id)
        .order("faculty_id")
        .order("student_id")
        .range(from, to)
    ),
    readAllRows((from, to) =>
      supabase
        .from("evaluation_forms")
        .select("faculty_id, student_id")
        .eq("period_id", activePeriod.id)
        .order("id")
        .range(from, to)
    ),
  ]);
  if (assignmentsResult.error || formsResult.error) {
    throw new HTTPException(400, {
      message:
        assignmentsResult.error?.message ??
        formsResult.error?.message ??
        "Could not load evaluation progress",
    });
  }

  const assignments = assignmentsResult.data as Array<{
    faculty_id: string;
    student_id: string;
    faculty:
      | {
          department: string;
          profile: { full_name: string } | Array<{ full_name: string }>;
        }
      | Array<{
          department: string;
          profile: { full_name: string } | Array<{ full_name: string }>;
        }>;
  }>;
  const submittedForms = formsResult.data as Array<{
    faculty_id: string;
    student_id: string;
  }>;

  const completedAssignments = new Set(
    submittedForms.map(row => `${row.faculty_id}:${row.student_id}`)
  );
  const departments = new Map<
    string,
    { expectedEvaluations: number; submittedEvaluations: number }
  >();
  const facultyProgress = new Map<
    string,
    {
      facultyId: string;
      name: string;
      department: string;
      expectedEvaluations: number;
      submittedEvaluations: number;
    }
  >();
  for (const assignment of assignments) {
    const facultyRecord = Array.isArray(assignment.faculty)
      ? assignment.faculty[0]
      : assignment.faculty;
    const department = facultyRecord?.department ?? "Unassigned department";
    const profile = Array.isArray(facultyRecord?.profile)
      ? facultyRecord.profile[0]
      : facultyRecord?.profile;
    const current = departments.get(department) ?? {
      expectedEvaluations: 0,
      submittedEvaluations: 0,
    };
    current.expectedEvaluations += 1;
    if (
      completedAssignments.has(
        `${assignment.faculty_id}:${assignment.student_id}`
      )
    ) {
      current.submittedEvaluations += 1;
    }
    departments.set(department, current);

    const faculty = facultyProgress.get(assignment.faculty_id) ?? {
      facultyId: assignment.faculty_id,
      name: profile?.full_name ?? "Faculty member",
      department,
      expectedEvaluations: 0,
      submittedEvaluations: 0,
    };
    faculty.expectedEvaluations += 1;
    if (
      completedAssignments.has(
        `${assignment.faculty_id}:${assignment.student_id}`
      )
    ) {
      faculty.submittedEvaluations += 1;
    }
    facultyProgress.set(assignment.faculty_id, faculty);
  }

  const expectedEvaluations = assignments.length;
  const submittedEvaluations = Array.from(departments.values()).reduce(
    (total, department) => total + department.submittedEvaluations,
    0
  );
  const overallAverage = null;

  return c.json({
    data: {
      facultyCount: faculty.count ?? 0,
      studentCount: students.count ?? 0,
      activePeriod,
      expectedEvaluations,
      submittedEvaluations,
      completionRate: expectedEvaluations
        ? Math.round((submittedEvaluations / expectedEvaluations) * 100)
        : 0,
      overallAverage,
      departments: Array.from(departments.entries())
        .map(([name, department]) => ({
          name,
          ...department,
          completionRate: department.expectedEvaluations
            ? Math.round(
                (department.submittedEvaluations /
                  department.expectedEvaluations) *
                  100
              )
            : 0,
        }))
        .sort((left, right) => left.name.localeCompare(right.name)),
      facultyProgress: Array.from(facultyProgress.values())
        .map(faculty => ({
          ...faculty,
          completionRate: faculty.expectedEvaluations
            ? Math.round(
                (faculty.submittedEvaluations / faculty.expectedEvaluations) *
                  100
              )
            : 0,
        }))
        .sort((left, right) => left.name.localeCompare(right.name)),
    },
  });
}

async function safeFacultyDashboardOverview(c: any) {
  const facultyId = c.get("user").id;
  const admin = adminClientOrThrow();
  let activePeriodResult = await admin
    .from("evaluation_periods")
    .select("id,school_year,semester,state")
    .in("state", ["open", "frozen"])
    .maybeSingle();
  if (isLegacySchemaError(activePeriodResult.error)) {
    activePeriodResult = (await admin
      .from("evaluation_periods")
      .select("id,school_year,semester,is_active")
      .eq("is_active", true)
      .maybeSingle()
      .then(result => ({
        ...result,
        data: result.data ? { ...result.data, state: "open" } : null,
      }))) as typeof activePeriodResult;
  }
  const activePeriod = unwrap(activePeriodResult);
  const liveProgress = activePeriod
    ? await getFacultySubmissionProgress(admin, facultyId, activePeriod.id)
    : null;
  const releasedPeriods = await getReleasedPeriodIds(admin, facultyId);
  let periodsResult = await admin
    .from("evaluation_periods")
    .select("id,school_year,semester,state")
    .in(
      "id",
      releasedPeriods.length
        ? releasedPeriods
        : ["00000000-0000-0000-0000-000000000000"]
    )
    .order("opened_at", { ascending: false });
  if (isLegacySchemaError(periodsResult.error)) {
    periodsResult = (await admin
      .from("evaluation_periods")
      .select("id,school_year,semester,is_active")
      .in(
        "id",
        releasedPeriods.length
          ? releasedPeriods
          : ["00000000-0000-0000-0000-000000000000"]
      )
      .order("opened_at", { ascending: false })
      .then(result => ({
        ...result,
        data:
          result.data?.map(period => ({ ...period, state: "closed" })) ?? null,
      }))) as typeof periodsResult;
  }
  const periods = unwrap(periodsResult) as Array<{
    id: string;
    school_year: string;
    semester: string;
    state: string;
  }>;
  const history = unwrap(
    await admin
      .from("faculty_performance_summary")
      .select("period_id,response_count,overall_score,interpretation")
      .eq("faculty_id", facultyId)
      .in(
        "period_id",
        releasedPeriods.length
          ? releasedPeriods
          : ["00000000-0000-0000-0000-000000000000"]
      )
      .gte("response_count", 3)
  ) as Array<{
    period_id: string;
    response_count: number;
    overall_score: number;
    interpretation: string;
  }>;
  const currentPeriod = activePeriod ?? periods[0] ?? null;
  const currentPerformance = activePeriod
    ? null
    : (history.find(row => row.period_id === currentPeriod?.id) ?? null);
  const releasedPerformance =
    currentPerformance && currentPeriod
      ? await getReleasedFacultyPerformance(admin, facultyId, currentPeriod.id)
      : null;
  const releasedSummary =
    currentPerformance && currentPeriod
      ? unwrap<{ availability: string; comments: string[] }>(
          await c.get("supabase").rpc("faculty_evaluation_summary", {
            p_faculty_id: facultyId,
            p_period_id: currentPeriod.id,
          })
        )
      : null;
  return c.json({
    data: {
      activePeriod: currentPeriod,
      availability: activePeriod
        ? "collecting"
        : currentPerformance
          ? "available"
          : "not_released",
      responseCount:
        liveProgress?.submitted ?? currentPerformance?.response_count ?? 0,
      assignedResponseCount:
        liveProgress?.assigned ??
        releasedPerformance?.assigned_response_count ??
        0,
      criteria: releasedPerformance?.criteria ?? [],
      comments:
        releasedSummary?.availability === "available"
          ? releasedSummary.comments
          : [],
      overallScore: currentPerformance?.overall_score ?? null,
      interpretation: currentPerformance?.interpretation ?? null,
      categoryScores: releasedPerformance?.category_scores ?? [],
      history: history.map(row => ({
        ...row,
        period: periods.find(period => period.id === row.period_id) ?? null,
      })),
    },
  });
}

async function getFacultySubmissionProgress(
  admin: SupabaseClient,
  facultyId: string,
  periodId: string
) {
  const [assignments, forms] = await Promise.all([
    admin
      .from("faculty_assignments")
      .select("faculty_id", { count: "exact", head: true })
      .eq("faculty_id", facultyId)
      .eq("period_id", periodId),
    admin
      .from("evaluation_forms")
      .select("id", { count: "exact", head: true })
      .eq("faculty_id", facultyId)
      .eq("period_id", periodId),
  ]);
  unwrap(assignments);
  unwrap(forms);
  return { assigned: assignments.count ?? 0, submitted: forms.count ?? 0 };
}

async function getReleasedFacultyPerformance(
  admin: SupabaseClient,
  facultyId: string,
  periodId: string
) {
  const [assignmentResult, formResult, questionResult] = await Promise.all([
    admin
      .from("faculty_assignments")
      .select("faculty_id", { count: "exact", head: true })
      .eq("faculty_id", facultyId)
      .eq("period_id", periodId),
    readAllRows((from, to) =>
      admin
        .from("evaluation_forms")
        .select("id,evaluation_scores(criteria_id,rating)")
        .eq("faculty_id", facultyId)
        .eq("period_id", periodId)
        .order("id")
        .range(from, to)
    ),
    readAllRows((from, to) =>
      admin
        .from("period_questions")
        .select("criteria_id,description,category_name,weight")
        .eq("period_id", periodId)
        .order("criteria_id")
        .range(from, to)
    ),
  ]);
  const assignedResponseCount = assignmentResult.count ?? 0;
  const forms = unwrap(formResult) as Array<{
    id: string;
    evaluation_scores: Array<{ criteria_id: string; rating: number | string }>;
  }>;
  const questions = unwrap(questionResult) as Array<{
    criteria_id: string;
    description: string;
    category_name: string;
    weight: number | string;
  }>;
  const questionsByCriterion = new Map(
    questions.map(question => [question.criteria_id, question])
  );
  const criteriaTotals = new Map<string, { total: number; count: number }>();
  const formScores = forms.map(form => {
    let weightedTotal = 0;
    let weightTotal = 0;
    form.evaluation_scores.forEach(score => {
      const question = questionsByCriterion.get(score.criteria_id);
      if (!question) return;
      const rating = Number(score.rating);
      const weight = Number(question.weight);
      weightedTotal += rating * weight;
      weightTotal += weight;
      const total = criteriaTotals.get(score.criteria_id) ?? {
        total: 0,
        count: 0,
      };
      total.total += rating;
      total.count += 1;
      criteriaTotals.set(score.criteria_id, total);
    });
    return weightTotal ? weightedTotal / weightTotal : null;
  });
  const scoredForms = formScores.filter(
    (score): score is number => score !== null
  );
  const criteria = questions.flatMap(question => {
    const total = criteriaTotals.get(question.criteria_id);
    return total
      ? [
          {
            id: question.criteria_id,
            description: question.description,
            category: question.category_name,
            score: Number((total.total / total.count).toFixed(2)),
          },
        ]
      : [];
  });
  const categories = new Map<
    string,
    { weightedTotal: number; weight: number }
  >();
  criteria.forEach(criterion => {
    const question = questionsByCriterion.get(criterion.id);
    if (!question) return;
    const category = categories.get(criterion.category) ?? {
      weightedTotal: 0,
      weight: 0,
    };
    const weight = Number(question.weight);
    const total = criteriaTotals.get(criterion.id)!;
    category.weightedTotal += (total.total / total.count) * weight;
    category.weight += weight;
    categories.set(criterion.category, category);
  });
  const overallScore = scoredForms.length
    ? Number(
        (
          scoredForms.reduce((total, score) => total + score, 0) /
          scoredForms.length
        ).toFixed(2)
      )
    : null;
  return {
    response_count: forms.length,
    assigned_response_count: assignedResponseCount,
    overall_score: overallScore,
    interpretation: overallScore === null ? null : interpretScore(overallScore),
    criteria,
    category_scores: Array.from(categories.entries())
      .map(([name, category]) => ({
        name,
        score: Number((category.weightedTotal / category.weight).toFixed(2)),
      }))
      .sort((left, right) => left.name.localeCompare(right.name)),
  };
}

function interpretScore(score: number) {
  if (score >= 3.25) return "Strongly Agree";
  if (score >= 2.5) return "Agree";
  if (score >= 1.75) return "Disagree";
  return "Strongly Disagree";
}
