import ReviewView from "@/components/ReviewView";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return <ReviewView attemptId={decodeURIComponent(attemptId)} />;
}
