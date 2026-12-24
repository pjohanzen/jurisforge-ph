import SprintReviewView from "@/components/SprintReviewView";

export default async function SprintReviewPage({
  params,
}: {
  params: Promise<{ sprintId: string }>;
}) {
  const { sprintId } = await params;
  return <SprintReviewView sprintId={decodeURIComponent(sprintId)} />;
}
