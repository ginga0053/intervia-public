"use client";

import { useState } from "react";
import { useRealtimeInterviewSession } from "@/lib/interview";
import { endInterviewAction } from "@/app/iv/[token]/actions";
import { InterviewMobile } from "./interview-mobile";
import { InterviewDesktop } from "./interview-desktop";
import { InterviewEndedView } from "./interview-ended-view";

type Props = {
  token: string;
  applicantName: string;
  questions: string[];
};

/**
 * スマホ版とPC版でレイアウトが大きく異なるため、レスポンシブ修飾子ではなく
 * 2コンポーネントに分け、セッション状態だけを共有している。
 */
export function InterviewScreen({ token, applicantName, questions }: Props) {
  const [consented, setConsented] = useState(false);

  if (!consented) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-shell px-5">
        <section className="w-[520px] max-w-full rounded-panel border border-line bg-surface px-8 py-10 shadow-card">
          <h1 className="text-[19px] font-bold">AI面接を開始する前に</h1>
          <div className="mt-5 space-y-3 text-[13px] leading-[1.8] text-muted">
            <p>面接ではマイクから取得した音声、氏名、エントリーシートの内容をOpenAIへ送信し、AIによる応答と文字起こしに利用します。</p>
            <p>音声ファイル自体は保存しません。文字起こしとAIの発話は、採用担当者が確認するためデータベースに保存します。</p>
            <p>同意しない場合は開始せず、採用担当者へ別の面接方法をお問い合わせください。</p>
          </div>
          <button
            type="button"
            onClick={() => setConsented(true)}
            className="mt-7 w-full cursor-pointer rounded-control bg-primary px-5 py-3 text-[13px] font-semibold text-white"
          >
            内容に同意して面接を開始
          </button>
        </section>
      </main>
    );
  }

  return (
    <ActiveInterview
      token={token}
      applicantName={applicantName}
      questions={questions}
    />
  );
}

function ActiveInterview({ token, applicantName, questions }: Props) {
  const { session, connection, error, disconnect } =
    useRealtimeInterviewSession(token, questions);
  const [ended, setEnded] = useState(false);
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  async function handleEnd() {
    setEnding(true);
    setEndError(null);
    disconnect();
    try {
      await endInterviewAction(token);
      setEnded(true);
    } catch (cause) {
      setEnding(false);
      setEndError(
        cause instanceof Error ? cause.message : "面接の終了に失敗しました。",
      );
    }
  }

  if (ended) return <InterviewEndedView />;

  // 接続に失敗したら、面接画面ではなく明確なエラーを出す（マイク不許可など）
  if (connection === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-shell px-5">
        <div className="w-[420px] max-w-full rounded-panel border border-line bg-surface px-8 py-10 text-center shadow-card">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-danger-soft text-[22px] font-bold text-danger">
            !
          </div>
          <h1 className="text-[17px] font-bold">面接を開始できませんでした</h1>
          <p className="mt-3 text-[13px] leading-[1.8] text-muted">
            {error ??
              "マイクの使用を許可し、ページを再読み込みしてください。"}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 cursor-pointer rounded-control bg-primary px-5 py-2.5 text-[13px] font-semibold text-white"
          >
            再試行
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <InterviewMobile session={session} onEnd={handleEnd} ending={ending} />
      <InterviewDesktop
        session={session}
        applicantName={applicantName}
        onEnd={handleEnd}
        ending={ending}
      />

      {connection === "connecting" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(255,255,255,0.86)]">
          <div className="flex flex-col items-center gap-4">
            <span className="size-8 animate-spin rounded-full border-[3px] border-line border-t-primary" />
            <span className="text-[13px] font-semibold text-body">
              面接に接続しています… マイクの使用を許可してください
            </span>
          </div>
        </div>
      )}

      {endError && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-control bg-danger px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-modal">
          {endError}
        </div>
      )}
    </>
  );
}
