import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function StudentDashboardPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="student" />;
}
