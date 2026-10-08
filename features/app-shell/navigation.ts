import type { Role } from "@shared/schemas";

export type WorkspaceRouteKey =
  | "dashboard"
  | "faculty"
  | "students"
  | "accounts"
  | "criteria"
  | "forms"
  | "reports"
  | "evaluate"
  | "history";

export const defaultWorkspacePath: Record<Role, string> = {
  admin: "/admin",
  student: "/student",
  faculty: "/faculty",
};
