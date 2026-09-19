import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

type FacultyReportPageProps = {
  params: Promise<{ facultyId: string }>;
};

export default async function FacultyReportPage({
  params,
}: FacultyReportPageProps) {
  const { facultyId } = await params;

  return (
    <WorkspaceRoute
      page="reports"
      requiredRole="admin"
      facultyId={facultyId}
    />
  );
}
