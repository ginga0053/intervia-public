"use client";

import { useEffect, useRef, useState } from "react";
import {
  ES_SECTIONS,
  ES_TOTAL_STEPS,
  firstIncompleteStep,
  missingRequiredFields,
  type EsDraft,
} from "@/lib/es-form";
import { saveEsDraftAction, submitEsAction } from "@/app/es/[token]/actions";
import { EsFieldRow } from "./es-field";
import { EsSubmittedView } from "./es-submitted-view";
import { SectionNav } from "./section-nav";

const COMPANY = "ABC株式会社";
const RECRUITMENT = "2027年卒採用";

/** 自動保存の待ち時間。最後の変更からこの時間だけ置いて保存する。 */
const AUTOSAVE_DELAY_MS = 1200;

type SaveState = "idle" | "saving" | "saved" | "error";

type Props = {
  token: string;
  initialDraft: EsDraft;
};

export function EsFormScreen({ token, initialDraft }: Props) {
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(initialDraft);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [submitting, setSubmitting] = useState(false);
  /** 提出の失敗と必須項目の不備を、まとめてこの1箇所に出す。 */
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // 「次へ」を押した時点で未入力だった必須項目。入力し直すと消える。
  const [invalidIds, setInvalidIds] = useState<string[]>([]);
  const skipAutosave = useRef(true);

  const section = ES_SECTIONS[step - 1];
  // 未入力のまま指摘した項目のうち、まだ埋まっていないものだけを赤くする
  // （入力された時点で自動的に消える）。
  const stillMissing = new Set(
    missingRequiredFields(section, draft).map((field) => field.id),
  );
  const shownInvalid = invalidIds.filter((id) => stillMissing.has(id));
  const isLast = step === ES_TOTAL_STEPS;
  const progress = `${Math.round((step / ES_TOTAL_STEPS) * 100)}%`;
  const nextLabel = isLast ? "提出する" : "次のセクションへ";

  // 下書きの自動保存。変更のたびにタイマーを張り直し、AUTOSAVE_DELAY_MS 静かになったら保存。
  useEffect(() => {
    if (skipAutosave.current) {
      skipAutosave.current = false;
      return;
    }
    setSaveState("saving");
    const timer = setTimeout(async () => {
      try {
        await saveEsDraftAction(token, draft);
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, token]);

  async function saveNow() {
    setSaveState("saving");
    try {
      await saveEsDraftAction(token, draft);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function goBack() {
    setFormError(null);
    setStep((current) => Math.max(1, current - 1));
  }

  /** セクション移動時に、最初の未入力項目まで画面をスクロールする。 */
  function focusField(fieldId: string) {
    requestAnimationFrame(() => {
      document
        .getElementById(`es-field-${fieldId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  async function handleSubmit() {
    // セクションナビで飛ばされた分も含め、全セクションを最終確認する。
    const incompleteStep = firstIncompleteStep(draft);
    if (incompleteStep !== null) {
      const missing = missingRequiredFields(
        ES_SECTIONS[incompleteStep - 1],
        draft,
      );
      setStep(incompleteStep);
      setInvalidIds(missing.map((field) => field.id));
      setFormError(
        `未入力の必須項目があります（${ES_SECTIONS[incompleteStep - 1].title}）。`,
      );
      focusField(missing[0].id);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await submitEsAction(token, draft);
      setDone(true);
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "提出に失敗しました。",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleNext() {
    const missing = missingRequiredFields(section, draft);
    if (missing.length > 0) {
      setInvalidIds(missing.map((field) => field.id));
      setFormError(`未入力の必須項目が ${missing.length} 件あります。`);
      focusField(missing[0].id);
      return;
    }

    setInvalidIds([]);
    setFormError(null);

    if (isLast) {
      void handleSubmit();
    } else {
      setStep((current) => Math.min(ES_TOTAL_STEPS, current + 1));
    }
  }

  if (done) return <EsSubmittedView justSubmitted />;

  return (
    <div className="flex min-h-screen flex-col bg-surface lg:block lg:bg-shell lg:pt-[22px] lg:pb-[60px]">
      <div className="flex flex-1 flex-col lg:mx-auto lg:max-w-[1000px] lg:px-5">
        <div className="flex flex-1 flex-col lg:block lg:overflow-hidden lg:rounded-panel lg:border lg:border-line lg:bg-surface lg:shadow-card">
          {/* --- スマホ版ヘッダー：企業名・進捗・現在セクション --- */}
          <div className="border-b border-line-soft px-5 pt-[14px] pb-3 lg:hidden">
            <div className="text-[11px] font-semibold tracking-[0.05em] text-primary">
              {COMPANY} {RECRUITMENT}
            </div>
            <div className="mt-0.5 text-[17px] font-bold">
              エントリーシート
            </div>
            <div className="mt-[11px] flex items-center gap-2.5">
              <ProgressBar value={progress} />
              <span className="whitespace-nowrap text-[11px] font-semibold text-muted">
                {step} / {ES_TOTAL_STEPS}
              </span>
            </div>
            <div className="mt-1.5 text-[12px] font-semibold text-body">
              {section.title}
            </div>
          </div>

          {/* --- PC版ヘッダー --- */}
          <div className="hidden h-[60px] items-center justify-between border-b border-line px-8 lg:flex">
            <div className="flex items-center gap-[9px] text-[15px] font-bold">
              <span className="grid size-[26px] place-items-center rounded-[7px] bg-primary text-[12px] font-bold text-white">
                面
              </span>
              {COMPANY}{" "}
              <span className="text-[13px] font-medium text-faint">
                {RECRUITMENT}
              </span>
            </div>
            <SaveStatus state={saveState} />
          </div>

          <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[248px_1fr]">
            <SectionNav
              step={step}
              onSelect={(next) => {
                setFormError(null);
                setStep(next);
              }}
            />

            <div className="flex flex-1 flex-col lg:block lg:px-[34px] lg:pt-7 lg:pb-[30px]">
              {/* --- PC版のセクション見出しと進捗 --- */}
              <div className="hidden lg:block">
                <div className="mb-1.5 flex items-center justify-between">
                  <div className="text-[17px] font-bold">{section.title}</div>
                  <div className="whitespace-nowrap text-[12px] font-semibold text-muted">
                    {step} / {ES_TOTAL_STEPS}
                  </div>
                </div>
                <div className="mb-6">
                  <ProgressBar value={progress} />
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-4 px-5 py-4 lg:grid lg:grid-cols-2 lg:gap-[22px] lg:p-0">
                {section.fields.map((field) => (
                  <EsFieldRow
                    key={field.id}
                    field={field}
                    draft={draft}
                    invalid={shownInvalid.includes(field.id)}
                    onChange={setDraft}
                  />
                ))}
              </div>

              {formError && (
                <div className="mx-5 rounded-control border border-danger/30 bg-danger-soft px-[13px] py-2.5 text-[12.5px] text-danger lg:mx-0">
                  {formError}
                </div>
              )}

              {/* --- スマホ版フッター --- */}
              <div className="flex gap-2.5 border-t border-line-soft px-5 pt-3 pb-5 lg:hidden">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={goBack}
                    disabled={submitting}
                    className="flex-1 cursor-pointer whitespace-nowrap rounded-[12px] border border-field bg-surface p-[13px] text-[14px] font-semibold text-body disabled:opacity-60"
                  >
                    戻る
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={saveNow}
                    disabled={submitting || saveState === "saving"}
                    className="flex-1 whitespace-nowrap rounded-[12px] border border-field bg-surface p-[13px] text-[14px] font-semibold text-body disabled:opacity-60"
                  >
                    一時保存
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={submitting}
                  className="flex-2 cursor-pointer whitespace-nowrap rounded-[12px] bg-primary p-[13px] text-[14px] font-semibold text-white disabled:opacity-70"
                >
                  {submitting ? "提出中…" : nextLabel}
                </button>
              </div>

              {/* --- PC版フッター --- */}
              <div className="mt-7 hidden justify-end gap-2.5 border-t border-line-soft pt-5 lg:flex">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={goBack}
                    disabled={submitting}
                    className="cursor-pointer whitespace-nowrap rounded-control-lg border border-field bg-surface px-5 py-[11px] text-[13.5px] font-semibold text-body disabled:opacity-60"
                  >
                    戻る
                  </button>
                )}
                <button
                  type="button"
                  onClick={saveNow}
                  disabled={submitting || saveState === "saving"}
                  className="cursor-pointer whitespace-nowrap rounded-control-lg border border-field bg-surface px-5 py-[11px] text-[13.5px] font-semibold text-body disabled:opacity-60"
                >
                  一時保存
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={submitting}
                  className="cursor-pointer whitespace-nowrap rounded-control-lg bg-primary px-6 py-[11px] text-[13.5px] font-semibold text-white disabled:opacity-70"
                >
                  {submitting ? "提出中…" : nextLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** PC版ヘッダー右の保存状態表示。 */
function SaveStatus({ state }: { state: SaveState }) {
  const text = {
    idle: "下書きは自動保存されます",
    saving: "保存中…",
    saved: "✓ 下書きを保存しました",
    error: "保存に失敗しました",
  }[state];

  const color =
    state === "error"
      ? "text-danger"
      : state === "saved"
        ? "text-st-done"
        : "text-muted";

  return (
    <div className={`whitespace-nowrap text-[12.5px] ${color}`}>{text}</div>
  );
}

function ProgressBar({ value }: { value: string }) {
  return (
    <div className="h-[5px] flex-1 overflow-hidden rounded-pill bg-line-soft">
      <div
        className="h-full rounded-pill bg-primary transition-[width] duration-300"
        style={{ width: value }}
      />
    </div>
  );
}
