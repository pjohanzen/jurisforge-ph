import SprintExamRoom from "@/components/SprintExamRoom";

export default async function SprintExamPage({
  params,
}: {
  params: Promise<{ sprintId: string }>;
}) {
  const { sprintId } = await params;
  return <SprintExamRoom sprintId={decodeURIComponent(sprintId)} />;
}
