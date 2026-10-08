import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

export default function AdministratorAccountsPage() {
  return <WorkspaceRoute page="accounts" requiredRole="admin" />;
}
