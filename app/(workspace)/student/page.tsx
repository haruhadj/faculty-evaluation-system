import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function StudentPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="student" />;
}
