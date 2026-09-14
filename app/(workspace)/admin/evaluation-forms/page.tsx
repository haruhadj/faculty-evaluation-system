import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function EvaluationMonitorPage() {
  return <WorkspaceRoute page="forms" requiredRole="admin" />;
}
