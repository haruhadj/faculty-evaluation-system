import { zValidator } from "@hono/zod-validator";
import {
  categorySchema,
  createFacultySchema,
  createStudentSchema,
  criterionSchema,
  listQuerySchema,
  passwordResetRequestSchema,
  profileUpdateSchema,
  submitEvaluationSchema,
  updateFacultySchema,
  updateStudentSchema,
  type Role,
} from "@shared/schemas";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { authenticate, createAdminClient, type AuthProfile } from "./supabase";

type Variables = { user: User; profile: AuthProfile; supabase: SupabaseClient };
export const api = new Hono<{ Variables: Variables }>();

api.use(
  "*",
  cors({
    origin: origin => origin,
    allowHeaders: ["Authorization", "Content-Type"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  })
);
api.get("/health", c =>
  c.json({ ok: true, service: "faculty-evaluation-api" })
);

api.post(
  "/auth/password-reset/check",
  zValidator("json", passwordResetRequestSchema),
  async c => {
    const { email } = c.req.valid("json");
    const admin = adminClientOrThrow();
    const user = await findAuthUserByEmail(admin, email.trim());
    if (!user) {
      throw new HTTPException(404, {
        message: "No configured account found for this email",
      });
    }
    const profileResult = await admin
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileResult.error || !profileResult.data) {
      throw new HTTPException(404, {
        message: "No configured account found for this email",
      });
    }
    return c.json({ configured: true });
  }
);

api.use("*", async (c, next) => {
  if (c.req.path === "/health" || c.req.path === "/auth/password-reset/check") {
    await next();
    return;
  }
  const token = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HTTPException(401, { message: "Sign in to continue" });
  let auth: Awaited<ReturnType<typeof authenticate>>;
  try {
    auth = await authenticate(token);
  } catch (error) {
    throwHttpExceptionFromAuth(error);
  }
  setAuthContext(c, auth);
  await next();
});

api.get("/auth/me", c =>
  c.json({
    user: { id: c.get("user").id, email: c.get("user").email },
    profile: c.get("profile"),
  })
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

api.get("/faculty", zValidator("query", listQuerySchema), listFaculty);
api.post(
  "/faculty",
  requireRole("admin"),
  zValidator("json", createFacultySchema),
  createFaculty
);
api.patch(
  "/faculty/:id",
  requireRole("admin"),
  zValidator("json", updateFacultySchema),
  updateFaculty
);
api.delete("/faculty/:id", requireRole("admin"), deletePerson);

api.get(
  "/students",
  requireRole("admin"),
  zValidator("query", listQuerySchema),
  listStudents
);
api.post(
  "/students",
  requireRole("admin"),
  zValidator("json", createStudentSchema),
  createStudent
);
api.patch(
  "/students/:id",
  requireRole("admin"),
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
api.post(
  "/criteria",
  requireRole("admin"),
  zValidator("json", criterionSchema),
  createCriterion
);
api.patch(
  "/criteria/:id",
  requireRole("admin"),
  zValidator("json", criterionSchema.partial()),
  updateCriterion
);

api.get("/evaluations/pending", requireRole("student"), listPendingEvaluations);
api.post(
  "/evaluations",
  requireRole("student"),
  zValidator("json", submitEvaluationSchema),
  submitEvaluation
);
api.get("/evaluations/mine", requireRole("student"), listMyEvaluations);
api.get(
  "/evaluations/faculty/:facultyId/summary",
  requireRole("faculty", "admin"),
  facultySummary
);

api.get(
  "/reports/faculty-performance",
  requireRole("admin"),
  zValidator("query", listQuerySchema),
  facultyPerformanceReport
);
api.get(
  "/reports/faculty-performance/export",
  requireRole("admin"),
  exportFacultyPerformance
);
api.get("/dashboard/admin-stats", requireRole("admin"), adminStats);
api.get(
  "/dashboard/admin-overview",
  requireRole("admin"),
  adminDashboardOverview
);

api.onError((error, c) => {
  if (error instanceof HTTPException)
    return c.json({ message: error.message }, error.status);
  console.error(error);
  return c.json({ message: "The request could not be completed" }, 500);
});

function setAuthContext(
  c: Parameters<MiddlewareHandler<{ Variables: Variables }>>[0],
  auth: { user: User; profile: AuthProfile; supabase: SupabaseClient }
) {
  c.set("user", auth.user);
  c.set("profile", auth.profile);
  c.set("supabase", auth.supabase);
}

function throwHttpExceptionFromAuth(error: unknown): never {
  if (error instanceof Error && error.message === "PROFILE_NOT_FOUND") {
    throw new HTTPException(403, {
      message: "Your account profile is not configured",
    });
  }
  throw new HTTPException(401, {
    message: "Your session is invalid or expired",
  });
}

function requireRole(
  ...roles: Role[]
): MiddlewareHandler<{ Variables: Variables }> {
  return async (c, next) => {
    if (!roles.includes(c.get("profile").role)) {
      throw new HTTPException(403, {
        message: "You do not have access to this action",
      });
    }
    await next();
  };
}

function unwrap<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error)
    throw new HTTPException(400, { message: result.error.message });
  return result.data;
}

function adminClientOrThrow() {
  const client = createAdminClient();
  if (!client)
    throw new HTTPException(503, {
      message: "User administration requires SUPABASE_SERVICE_ROLE_KEY",
    });
  return client;
}

async function findAuthUserByEmail(
  admin: SupabaseClient,
  email: string
) {
  const normalizedEmail = email.toLowerCase();
  for (let page = 1; ; page += 1) {
    const result = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (result.error) return null;
    const user = result.data.users.find(
      candidate => candidate.email?.toLowerCase() === normalizedEmail
    );
    if (user) return user;
    if (result.data.users.length < 1000) return null;
  }
}

async function listFaculty(c: any) {
  const { search, department } = c.req.valid("query");
  let query = c
    .get("supabase")
    .from("faculty")
    .select(
      "id, employee_number, department, position, profile:profiles!inner(full_name)"
    )
    .order("department");
  if (department) query = query.eq("department", department);
  if (search)
    query = query.or(
      `employee_number.ilike.%${search}%,department.ilike.%${search}%`
    );
  return c.json({ data: unwrap(await query) });
}

async function createFaculty(c: any) {
  const input = c.req.valid("json");
  return invitePerson(c, "faculty", input, {
    employee_number: input.employeeNumber,
    department: input.department,
    position: input.position,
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
  role: "faculty" | "student",
  input: { email: string; fullName: string },
  record: Record<string, unknown>
) {
  const admin = adminClientOrThrow();
  const invited = await admin.auth.admin.inviteUserByEmail(input.email, {
    data: { full_name: input.fullName, role },
  });
  if (invited.error || !invited.data.user)
    throw new HTTPException(400, {
      message: invited.error?.message ?? `Could not invite ${role}`,
    });
  const id = invited.data.user.id;
  const profile = await admin
    .from("profiles")
    .insert({ id, full_name: input.fullName, role });
  if (profile.error) {
    await admin.auth.admin.deleteUser(id);
    throw new HTTPException(400, { message: profile.error.message });
  }
  const inserted = await admin
    .from(role)
    .insert({ id, ...record })
    .select()
    .single();
  if (inserted.error) {
    await admin.auth.admin.deleteUser(id);
    throw new HTTPException(400, { message: inserted.error.message });
  }
  return c.json({ data: inserted.data }, 201);
}

async function updateFaculty(c: any) {
  const id = c.req.param("id");
  const { fullName, employeeNumber, department, position } =
    c.req.valid("json");
  const supabase = c.get("supabase");
  if (fullName)
    unwrap(
      await supabase
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", id)
    );
  const patch = {
    ...(employeeNumber && { employee_number: employeeNumber }),
    ...(department && { department }),
    ...(position && { position }),
  };
  const data = Object.keys(patch).length
    ? unwrap(
        await supabase
          .from("faculty")
          .update(patch)
          .eq("id", id)
          .select()
          .single()
      )
    : null;
  return c.json({ data });
}

async function deletePerson(c: any) {
  const result = await adminClientOrThrow().auth.admin.deleteUser(
    c.req.param("id")
  );
  if (result.error)
    throw new HTTPException(400, { message: result.error.message });
  return c.body(null, 204);
}

async function listStudents(c: any) {
  const { search } = c.req.valid("query");
  let query = c
    .get("supabase")
    .from("students")
    .select(
      "id, student_number, course, year_level, profile:profiles!inner(full_name)"
    )
    .order("student_number");
  if (search)
    query = query.or(
      `student_number.ilike.%${search}%,course.ilike.%${search}%`
    );
  return c.json({ data: unwrap(await query) });
}

async function updateStudent(c: any) {
  const id = c.req.param("id");
  const { fullName, studentNumber, course, yearLevel } = c.req.valid("json");
  const supabase = c.get("supabase");
  if (fullName)
    unwrap(
      await supabase
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", id)
    );
  const patch = {
    ...(studentNumber && { student_number: studentNumber }),
    ...(course && { course }),
    ...(yearLevel && { year_level: yearLevel }),
  };
  const data = Object.keys(patch).length
    ? unwrap(
        await supabase
          .from("students")
          .update(patch)
          .eq("id", id)
          .select()
          .single()
      )
    : null;
  return c.json({ data });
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
        "faculty_id, course_code, faculty:faculty!inner(id, department, position, profile:profiles!inner(full_name)), period:evaluation_periods!inner(id, school_year, semester, is_active)"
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
        !completed.has(`${row.faculty_id}:${row.period.id}`)
    ),
  });
}

async function submitEvaluation(c: any) {
  const input = c.req.valid("json");
  const { data, error } = await c.get("supabase").rpc("submit_evaluation", {
    p_faculty_id: input.facultyId,
    p_scores: input.scores,
    p_overall_comment: input.overallComment ?? null,
  });
  if (error)
    throw new HTTPException(
      /already evaluated/i.test(error.message) ? 409 : (400 as 400),
      { message: error.message }
    );
  return c.json({ data }, 201);
}

async function listMyEvaluations(c: any) {
  const data = unwrap(
    await c
      .get("supabase")
      .from("evaluation_forms")
      .select(
        "id, submitted_at, faculty:faculty!inner(department, position, profile:profiles!inner(full_name)), period:evaluation_periods!inner(school_year, semester)"
      )
      .eq("student_id", c.get("user").id)
      .order("submitted_at", { ascending: false })
  );
  return c.json({ data });
}

async function facultySummary(c: any) {
  const facultyId = c.req.param("facultyId");
  const profile = c.get("profile");
  if (profile.role === "faculty" && profile.id !== facultyId)
    throw new HTTPException(403, {
      message: "Faculty members can only view their own results",
    });
  const { data, error } = await c
    .get("supabase")
    .rpc("faculty_evaluation_summary", {
      p_faculty_id: facultyId,
      p_period_id: c.req.query("periodId") || null,
    });
  return c.json({ data: unwrap({ data, error }) });
}

async function facultyPerformanceReport(c: any) {
  const { department, periodId } = c.req.valid("query");
  let query = c
    .get("supabase")
    .from("faculty_performance_summary")
    .select("*")
    .order("overall_score", { ascending: false });
  if (department) query = query.eq("department", department);
  if (periodId) query = query.eq("period_id", periodId);
  return c.json({ data: unwrap(await query) });
}

async function exportFacultyPerformance(c: any) {
  const rows = unwrap(
    await c
      .get("supabase")
      .from("faculty_performance_summary")
      .select(
        "faculty_name, department, position, response_count, overall_score, interpretation"
      )
      .order("overall_score", { ascending: false })
  ) as Array<Record<string, unknown>>;
  const headers = [
    "faculty_name",
    "department",
    "position",
    "response_count",
    "overall_score",
    "interpretation",
  ];
  const escape = (value: unknown) =>
    `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    headers.join(","),
    ...rows.map(row => headers.map(key => escape(row[key])).join(",")),
  ].join("\n");
  c.header("Content-Type", "text/csv; charset=utf-8");
  c.header(
    "Content-Disposition",
    "attachment; filename=faculty-performance.csv"
  );
  return c.body(csv);
}

async function adminStats(c: any) {
  const supabase = c.get("supabase");
  const [faculty, students, evaluations] = await Promise.all([
    supabase.from("faculty").select("id", { count: "exact", head: true }),
    supabase.from("students").select("id", { count: "exact", head: true }),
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
  const supabase = c.get("supabase");
  const [faculty, students, activePeriodResult] = await Promise.all([
    supabase.from("faculty").select("id", { count: "exact", head: true }),
    supabase.from("students").select("id", { count: "exact", head: true }),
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
      },
    });
  }

  const [assignmentsResult, formsResult, performanceResult] =
    await Promise.all([
      supabase
        .from("faculty_assignments")
        .select("faculty_id, student_id, faculty:faculty!inner(department)")
        .eq("period_id", activePeriod.id),
      supabase
        .from("evaluation_forms")
        .select("faculty_id, student_id")
        .eq("period_id", activePeriod.id),
      supabase
        .from("faculty_performance_summary")
        .select("overall_score, response_count")
        .eq("period_id", activePeriod.id),
    ]);
  if (assignmentsResult.error || formsResult.error || performanceResult.error) {
    throw new HTTPException(400, {
      message:
        assignmentsResult.error?.message ??
        formsResult.error?.message ??
        performanceResult.error?.message ??
        "Could not load evaluation progress",
    });
  }

  const assignments = assignmentsResult.data as Array<{
    faculty_id: string;
    student_id: string;
    faculty: { department: string } | Array<{ department: string }>;
  }>;
  const submittedForms = formsResult.data as Array<{
    faculty_id: string;
    student_id: string;
  }>;
  const performanceRows = performanceResult.data as Array<{
    overall_score: number | string;
    response_count: number | string;
  }>;

  const completedAssignments = new Set(
    submittedForms.map(row => `${row.faculty_id}:${row.student_id}`)
  );
  const departments = new Map<
    string,
    { expectedEvaluations: number; submittedEvaluations: number }
  >();
  for (const assignment of assignments) {
    const facultyRecord = Array.isArray(assignment.faculty)
      ? assignment.faculty[0]
      : assignment.faculty;
    const department = facultyRecord?.department ?? "Unassigned department";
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
  }

  const expectedEvaluations = assignments.length;
  const submittedEvaluations = Array.from(departments.values()).reduce(
    (total, department) => total + department.submittedEvaluations,
    0
  );
  const scoredResponses = performanceRows.reduce(
    (total, row) => total + Number(row.response_count),
    0
  );
  const overallAverage = scoredResponses
    ? Number(
        (
          performanceRows.reduce(
            (total, row) =>
              total + Number(row.overall_score) * Number(row.response_count),
            0
          ) / scoredResponses
        ).toFixed(2)
      )
    : null;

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
    },
  });
}
