import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function AdminDashboardPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="admin" />;
}
