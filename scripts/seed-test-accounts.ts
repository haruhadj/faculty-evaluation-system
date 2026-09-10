import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url) {
  throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing from .env.");
}
if (!serviceRoleKey) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing from .env; the publishable key cannot create accounts.");
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const accounts = [
  {
    email: "test.admin@olac.local",
    password: "OLAC-Test-Admin-2026!",
    fullName: "Test Administrator",
    role: "admin" as const,
  },
  {
    email: "test.student@olac.local",
    password: "OLAC-Test-Student-2026!",
    fullName: "Test Student",
    role: "student" as const,
    studentNumber: "TEST-2026-001",
    course: "BS Computer Science",
    yearLevel: 3,
  },
  {
    email: "test.faculty@olac.local",
    password: "OLAC-Test-Faculty-2026!",
    fullName: "Test Faculty",
    role: "faculty" as const,
    employeeNumber: "TEST-FAC-001",
    department: "BS Computer Science",
    position: "Instructor I",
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
  if (account.role === "student") {
    const result = await supabase
      .from("students")
      .upsert({
        id: user.id,
        student_number: account.studentNumber,
        course: account.course,
        year_level: account.yearLevel,
      });
    if (result.error) throw result.error;
  }
  if (account.role === "faculty") {
    const result = await supabase
      .from("faculty")
      .upsert({
        id: user.id,
        employee_number: account.employeeNumber,
        department: account.department,
        position: account.position,
      });
    if (result.error) throw result.error;
  }
  console.log(
    `${account.role.padEnd(7)} ${account.email}  ${account.password}`
  );
}

const { data: student } = await supabase
  .from("profiles")
  .select("id")
  .eq("role", "student")
  .eq("full_name", "Test Student")
  .single();
const { data: faculty } = await supabase
  .from("profiles")
  .select("id")
  .eq("role", "faculty")
  .eq("full_name", "Test Faculty")
  .single();
const { data: period } = await supabase
  .from("evaluation_periods")
  .select("id")
  .eq("is_active", true)
  .single();
if (student && faculty && period) {
  const assignment = await supabase
    .from("faculty_assignments")
    .upsert({
      student_id: student.id,
      faculty_id: faculty.id,
      period_id: period.id,
      course_code: "CS 204",
    });
  if (assignment.error) throw assignment.error;
}

console.log(
  "Test accounts are ready. These credentials are for development only."
);
