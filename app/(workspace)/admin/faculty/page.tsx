import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function FacultyAdministrationPage() {
  return <WorkspaceRoute page="faculty" requiredRole="admin" />;
}
