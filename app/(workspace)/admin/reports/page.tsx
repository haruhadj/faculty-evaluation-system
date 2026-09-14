import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function PerformanceReportsPage() {
  return <WorkspaceRoute page="reports" requiredRole="admin" />;
}
