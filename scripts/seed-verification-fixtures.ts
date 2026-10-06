import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

assert.equal(
  process.env.VERIFY_STAGING_CONFIRM,
  "synthetic-only",
  "Fixture seeding requires VERIFY_STAGING_CONFIRM=synthetic-only"
);

const requiredEnvironment = (name: string) => {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
};

const supabase = createClient(
  requiredEnvironment("NEXT_PUBLIC_SUPABASE_URL"),
  requiredEnvironment("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } }
);

type FixtureAccount = {
  role: "admin" | "student" | "faculty";
  email: string;
  password: string;
  fullName: string;
  studentNumber?: string;
  course?: string;
  yearLevel?: number;
  employeeNumber?: string;
  department?: string;
  position?: string;
};

const accounts: FixtureAccount[] = [
  {
    role: "admin",
    email: requiredEnvironment("VERIFY_ADMIN_EMAIL"),
    password: requiredEnvironment("VERIFY_ADMIN_PASSWORD"),
    fullName: "Staging Administrator",
  },
  {
    role: "admin",
    email: "admin.two@staging.faculty-evaluation.test",
    password: requiredEnvironment("VERIFY_ADMIN_PASSWORD"),
    fullName: "Staging Administrator Two",
  },
  {
    role: "student",
    email: requiredEnvironment("VERIFY_STUDENT_EMAIL"),
    password: requiredEnvironment("VERIFY_STUDENT_PASSWORD"),
    fullName: requiredEnvironment("VERIFY_STUDENT_NAME"),
    studentNumber: requiredEnvironment("VERIFY_STUDENT_NUMBER"),
    course: requiredEnvironment("VERIFY_STUDENT_COURSE"),
    yearLevel: Number(requiredEnvironment("VERIFY_STUDENT_YEAR_LEVEL")),
  },
  {
    role: "faculty",
    email: requiredEnvironment("VERIFY_FACULTY_EMAIL"),
    password: requiredEnvironment("VERIFY_FACULTY_PASSWORD"),
    fullName: requiredEnvironment("VERIFY_FACULTY_NAME"),
    employeeNumber: requiredEnvironment("VERIFY_FACULTY_NUMBER"),
    department: requiredEnvironment("VERIFY_FACULTY_DEPARTMENT"),
    position: requiredEnvironment("VERIFY_FACULTY_POSITION"),
  },
  ...[2, 3, 4].map(index => ({
    role: "student" as const,
    email: `student.${index}@staging.faculty-evaluation.test`,
    password: requiredEnvironment("VERIFY_STUDENT_PASSWORD"),
    fullName: `Staging Student ${index}`,
    studentNumber: `STAGING-2026-00${index}`,
    course: requiredEnvironment("VERIFY_STUDENT_COURSE"),
    yearLevel: Number(requiredEnvironment("VERIFY_STUDENT_YEAR_LEVEL")),
  })),
];

async function findOrCreateUser(account: FixtureAccount) {
  const users = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (users.error) throw users.error;
  const existing = users.data.users.find(user => user.email === account.email);
  if (existing) return existing;
  const created = await supabase.auth.admin.createUser({
    email: account.email,
    password: account.password,
    email_confirm: true,
    user_metadata: { full_name: account.fullName, role: account.role },
  });
  if (created.error || !created.data.user)
    throw created.error ?? new Error(`Could not create ${account.email}`);
  return created.data.user;
}

const studentIds: string[] = [];
let facultyId = "";
for (const account of accounts) {
  const user = await findOrCreateUser(account);
  const profile = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: account.fullName, role: account.role });
  if (profile.error) throw profile.error;
  if (account.role === "student") {
    studentIds.push(user.id);
    const record = await supabase.from("students").upsert({
      id: user.id,
      student_number: account.studentNumber!,
      course: account.course!,
      year_level: account.yearLevel!,
    });
    if (record.error) throw record.error;
  }
  if (account.role === "faculty") {
    facultyId = user.id;
    const record = await supabase.from("faculty").upsert({
      id: user.id,
      employee_number: account.employeeNumber!,
      department: account.department!,
      position: account.position!,
    });
    if (record.error) throw record.error;
  }
}

let period = await supabase
  .from("evaluation_periods")
  .select("id,state")
  .in("state", ["open", "frozen"])
  .maybeSingle();
if (period.error) throw period.error;
assert(
  period.data?.state !== "frozen",
  "Resume or close the frozen staging period before seeding"
);
if (!period.data) {
  const draft = await supabase
    .from("evaluation_periods")
    .insert({
      school_year: "Synthetic staging",
      semester: "Verification",
      state: "draft",
    })
    .select("id")
    .single();
  if (draft.error) throw draft.error;
  period = await supabase
    .from("evaluation_periods")
    .update({ state: "open" })
    .eq("id", draft.data.id)
    .select("id,state")
    .single();
  if (period.error) throw period.error;
}
assert(period.data, "An open verification period is required");
for (const studentId of studentIds) {
  const assignment = await supabase.from("faculty_assignments").upsert(
    {
      student_id: studentId,
      faculty_id: facultyId,
      period_id: period.data.id,
      course_code: requiredEnvironment("VERIFY_ASSIGNMENT_COURSE_CODE"),
    },
    { onConflict: "faculty_id,student_id,period_id", ignoreDuplicates: true }
  );
  if (assignment.error) throw assignment.error;
}
console.log("Synthetic staging verification fixtures are ready.");
