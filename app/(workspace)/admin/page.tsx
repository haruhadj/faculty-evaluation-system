import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function AdminPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="admin" />;
}
