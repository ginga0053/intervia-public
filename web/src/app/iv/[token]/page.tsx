import { notFound } from "next/navigation";
import { InterviewScreen } from "@/components/interview/interview-screen";
import { InterviewEndedView } from "@/components/interview/interview-ended-view";
import { resolveIvAccess } from "@/server/interview";

export const metadata = {
  title: "一次面接（AI面接官）| 面接AI",
};

// トークンごとに内容が変わるためプリレンダーしない。
export const dynamic = "force-dynamic";

export default async function InterviewPage({
  params,
}: {
  // Next.js 16 では params は Promise
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const access = await resolveIvAccess(token);

  if (access.status === "invalid") notFound();
  if (access.status === "ended") return <InterviewEndedView />;

  return (
    <InterviewScreen
      token={token}
      applicantName={access.applicantName}
      questions={access.questions}
    />
  );
}
