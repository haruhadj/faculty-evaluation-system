import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function FacultyPage() {
  return <WorkspaceRoute page="dashboard" requiredRole="faculty" />;
}
