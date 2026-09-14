import { WorkspaceRoute } from "@/features/workspace/WorkspaceRoute";

type StudentEvaluationPageProps = {
  params: Promise<{ facultyId: string }>;
};

export default async function StudentEvaluationPage({
  params,
}: StudentEvaluationPageProps) {
  const { facultyId } = await params;
  return (
    <WorkspaceRoute
      facultyId={facultyId}
      page="evaluate"
      requiredRole="student"
    />
  );
}
