import "dotenv/config";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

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

const accounts = [
  {
    role: "student" as const,
    email: requiredEnvironment("VERIFY_STUDENT_EMAIL"),
    password: requiredEnvironment("VERIFY_STUDENT_PASSWORD"),
    fullName: requiredEnvironment("VERIFY_STUDENT_NAME"),
    studentNumber: requiredEnvironment("VERIFY_STUDENT_NUMBER"),
    course: requiredEnvironment("VERIFY_STUDENT_COURSE"),
    yearLevel: Number(requiredEnvironment("VERIFY_STUDENT_YEAR_LEVEL")),
  },
  {
    role: "faculty" as const,
    email: requiredEnvironment("VERIFY_FACULTY_EMAIL"),
    password: requiredEnvironment("VERIFY_FACULTY_PASSWORD"),
    fullName: requiredEnvironment("VERIFY_FACULTY_NAME"),
    employeeNumber: requiredEnvironment("VERIFY_FACULTY_NUMBER"),
    department: requiredEnvironment("VERIFY_FACULTY_DEPARTMENT"),
    position: requiredEnvironment("VERIFY_FACULTY_POSITION"),
  },
];

async function findOrCreateUser(account: (typeof accounts)[number]) {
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

for (const account of accounts) {
  const user = await findOrCreateUser(account);
  const profile = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: account.fullName, role: account.role });
  if (profile.error) throw profile.error;
  const record =
    account.role === "student"
      ? await supabase.from("students").upsert({
          id: user.id,
          student_number: account.studentNumber,
          course: account.course,
          year_level: account.yearLevel,
        })
      : await supabase.from("faculty").upsert({
          id: user.id,
          employee_number: account.employeeNumber,
          department: account.department,
          position: account.position,
        });
  if (record.error) throw record.error;
}

const [student, faculty, period] = await Promise.all([
  supabase
    .from("profiles")
    .select("id")
    .eq("full_name", accounts[0].fullName)
    .single(),
  supabase
    .from("profiles")
    .select("id")
    .eq("full_name", accounts[1].fullName)
    .single(),
  supabase
    .from("evaluation_periods")
    .select("id")
    .eq("is_active", true)
    .single(),
]);
if (student.error) throw student.error;
if (faculty.error) throw faculty.error;
if (period.error) throw period.error;
const assignment = await supabase.from("faculty_assignments").upsert({
  student_id: student.data.id,
  faculty_id: faculty.data.id,
  period_id: period.data.id,
  course_code: requiredEnvironment("VERIFY_ASSIGNMENT_COURSE_CODE"),
});
if (assignment.error) throw assignment.error;
console.log("Verification fixtures are ready.");
