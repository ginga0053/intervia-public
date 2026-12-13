"use client";

import type { InterviewSession } from "@/lib/interview";
import { AiAvatar } from "./ai-avatar";

const COMPANY = "ABC株式会社";

type Props = {
  session: InterviewSession;
  applicantName: string;
  onEnd: () => void;
  ending: boolean;
};

/** PC版。他画面と同じライト基調で、左に大型ステージ、右に幅380pxのサイドパネル。 */
export function InterviewDesktop({
  session,
  applicantName,
  onEnd,
  ending,
}: Props) {
  const speaking = session.phase === "speaking";

  return (
    <div className="hidden bg-shell pt-[22px] pb-[60px] lg:block">
      <div className="mx-auto max-w-[1000px] px-5">
        <div className="overflow-hidden rounded-modal border border-line bg-surface shadow-card">
          <header className="flex h-14 items-center justify-between border-b border-line px-7">
            <div className="flex items-center gap-2.5">
              <span className="grid size-6 place-items-center rounded-md bg-primary text-[11px] font-bold text-white">
                面
              </span>
              <div>
                <div className="text-[13.5px] font-bold">
                  一次面接（AI面接官）
                </div>
                <div className="text-[10.5px] text-faint">
                  {COMPANY} ・ {applicantName} さん
                </div>
              </div>
            </div>
            <span className="flex items-center gap-1.5 whitespace-nowrap rounded-pill bg-danger-soft px-3 py-1.5 text-[12.5px] font-bold text-danger">
              <span className="size-[7px] rounded-full bg-danger" />
              {session.elapsed}
            </span>
          </header>

          <div className="grid min-h-[440px] grid-cols-[1fr_380px]">
            <div
              className="flex flex-col items-center justify-center gap-[22px] p-10"
              style={{ backgroundImage: "var(--gradient-stage)" }}
            >
              <AiAvatar variant="desktop" phase={session.phase} />
              <div
                className={`min-h-[22px] text-[15px] font-semibold ${
                  speaking ? "text-primary" : "text-listening-ink"
                }`}
              >
                {speaking
                  ? "AI面接官が話しています…"
                  : "あなたの回答を聞いています…"}
              </div>
            </div>

            <div className="flex flex-col border-l border-line bg-canvas px-[26px] pt-[26px] pb-[22px]">
              <div className="rounded-panel border border-line bg-bubble px-[18px] py-4">
                <div className="text-[15px] font-semibold leading-[1.75]">
                  {session.question}
                </div>
              </div>

              {/* 応募者の発話は記録するだけで画面には出さない。 */}
              <div className="flex-1" />

              <div className="flex items-center justify-center gap-[22px] border-t border-line pt-4">
                <ControlButton label="ミュート" icon="🎙" />
                <div className="flex flex-col items-center gap-[5px]">
                  <button
                    type="button"
                    onClick={onEnd}
                    disabled={ending}
                    className="size-[58px] cursor-pointer whitespace-nowrap rounded-full bg-danger text-[13px] font-bold text-white shadow-[0_6px_18px_rgba(212,59,59,.35)] disabled:opacity-70"
                  >
                    {ending ? "…" : "終了"}
                  </button>
                  <span className="whitespace-nowrap text-[10.5px] text-muted">
                    面接を終える
                  </span>
                </div>
                <ControlButton label="字幕" icon="字" iconSize="16px" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ControlButton({
  label,
  icon,
  iconSize = "18px",
}: {
  label: string;
  icon: string;
  iconSize?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-[5px]">
      <span
        className="grid size-12 place-items-center rounded-full border border-field bg-surface"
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
