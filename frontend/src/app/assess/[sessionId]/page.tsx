import "./assessment-print.css";
import CandidateAssessmentRoom from "@/components/candidate/CandidateAssessmentRoom";

export default async function CandidateAssessmentPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <CandidateAssessmentRoom sessionId={sessionId} />;
}
