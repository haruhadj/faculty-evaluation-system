import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function StudentHistoryPage() {
  return <WorkspaceRoute page="history" requiredRole="student" />;
}
