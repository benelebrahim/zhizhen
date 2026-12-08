import RecruiterWorkbench from "@/components/recruiter/RecruiterWorkbench";

export default async function RecruiterSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <RecruiterWorkbench activeSessionId={sessionId} />;
}
