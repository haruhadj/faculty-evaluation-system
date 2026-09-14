import assert from "node:assert/strict";

export type VerificationRole = "Administrator" | "Student" | "Faculty";

type VerificationAccount = {
  role: VerificationRole;
  email: string;
  password: string;
};

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  assert(value, `${name} is required`);
  return value;
}

export function verificationAccounts(): VerificationAccount[] {
  return [
    {
      role: "Administrator",
      email: verificationEmail("Administrator"),
      password: requiredEnvironment("VERIFY_ADMIN_PASSWORD"),
    },
    {
      role: "Student",
      email: verificationEmail("Student"),
      password: requiredEnvironment("VERIFY_STUDENT_PASSWORD"),
    },
    {
      role: "Faculty",
      email: verificationEmail("Faculty"),
      password: requiredEnvironment("VERIFY_FACULTY_PASSWORD"),
    },
  ];
}

export function verificationEmail(role: VerificationRole) {
  const environmentName =
    role === "Administrator"
      ? "VERIFY_ADMIN_EMAIL"
      : role === "Student"
        ? "VERIFY_STUDENT_EMAIL"
        : "VERIFY_FACULTY_EMAIL";
  return requiredEnvironment(environmentName);
}
