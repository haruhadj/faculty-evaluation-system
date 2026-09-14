import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function FacultyDashboardPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="faculty" />;
}
