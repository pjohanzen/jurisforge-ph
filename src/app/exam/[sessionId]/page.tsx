import ExamRoom from "@/components/ExamRoom";

export default async function ExamPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <ExamRoom sessionId={decodeURIComponent(sessionId)} />;
}
