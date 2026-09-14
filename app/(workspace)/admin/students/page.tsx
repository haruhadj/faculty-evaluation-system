import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function StudentAdministrationPage() {
  return <WorkspaceRoute page="students" requiredRole="admin" />;
}
