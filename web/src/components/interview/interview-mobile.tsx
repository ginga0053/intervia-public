"use client";

import type { InterviewSession } from "@/lib/interview";
import { AiAvatar } from "./ai-avatar";

const COMPANY = "ABC株式会社";

type Props = {
  session: InterviewSession;
  onEnd: () => void;
  ending: boolean;
};

/** スマホ版。PC版とはレイアウトが大きく異なるため別コンポーネントにしている。 */
export function InterviewMobile({ session, onEnd, ending }: Props) {
  const speaking = session.phase === "speaking";

  return (
    <div className="flex min-h-screen flex-col bg-surface lg:hidden">
      <header className="flex items-center justify-between px-5 py-3">
        <div>
          <div className="text-[11px] font-semibold text-muted">{COMPANY}</div>
          <div className="text-[14px] font-bold">一次面接（AI面接官）</div>
        </div>
        <span className="flex items-center gap-1.5 whitespace-nowrap rounded-pill bg-danger-soft px-[11px] py-[5px] text-[12px] font-bold text-danger">
          <span className="size-[7px] rounded-full bg-danger" />
          {session.elapsed}
        </span>
      </header>

      <div className="flex flex-col items-center px-5 pt-6 pb-2">
        <AiAvatar variant="mobile" phase={session.phase} />
        <div
          className={`mt-[14px] min-h-5 text-[13px] font-semibold ${
            speaking ? "text-primary" : "text-listening-ink"
          }`}
        >
          {speaking
            ? "AI面接官が話しています…"
            : "あなたの回答を聞いています…"}
        </div>
      </div>

      <div className="mx-4 mt-3 min-h-24 rounded-panel border border-line bg-bubble px-[17px] py-[15px]">
        <div className="text-[14.5px] font-semibold leading-[1.75]">
          {session.question}
        </div>
      </div>

      {/* 応募者の発話は記録するだけで画面には出さない。 */}

      <div className="flex items-center justify-center gap-[26px] px-5 pt-[18px] pb-6">
        <ControlButton label="ミュート" icon="🎙" />
        <div className="flex flex-col items-center gap-[5px]">
          <button
            type="button"
            onClick={onEnd}
            disabled={ending}
            className="size-16 cursor-pointer whitespace-nowrap rounded-full bg-danger text-[13px] font-bold text-white shadow-[0_6px_18px_rgba(212,59,59,.35)] disabled:opacity-70"
          >
            {ending ? "…" : "終了"}
          </button>
          <span className="whitespace-nowrap text-[10.5px] text-muted">
            面接を終える
          </span>
        </div>
        <ControlButton label="字幕" icon="字" iconSize="17px" />
      </div>
    </div>
  );
}

/** 本番ではアイコンをプロジェクトのアイコンライブラリ（lucide 等）に置き換える。 */
function ControlButton({
  label,
  icon,
  iconSize = "19px",
}: {
  label: string;
  icon: string;
  iconSize?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-[5px]">
      <span
        className="grid size-[52px] place-items-center rounded-full border border-field bg-surface"
        style={{ fontSize: iconSize }}
      >
        {icon}
      </span>
      <span className="whitespace-nowrap text-[10.5px] text-muted">
        {label}
      </span>
    </div>
  );
}
