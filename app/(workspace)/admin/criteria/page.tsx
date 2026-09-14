import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function QuestionnairePage() {
  return <WorkspaceRoute page="criteria" requiredRole="admin" />;
}
