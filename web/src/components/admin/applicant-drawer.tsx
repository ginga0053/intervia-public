"use client";

import { useEffect, useState } from "react";
import { getApplicantDetailAction } from "@/app/admin/actions";
import type {
  ApplicantDetail,
  EsDisplaySection,
  TranscriptLine,
} from "@/lib/applicant-detail";
import type { ApplicantListItem } from "@/lib/applicants";

export type DrawerTab = "es" | "log";

type Props = {
  applicant: ApplicantListItem;
  tab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  /** 削除の確認モーダルを開く。実際の削除は呼び出し側が担う。 */
  onRequestDelete: () => void;
  onClose: () => void;
};

function tabClass(active: boolean) {
  return `cursor-pointer whitespace-nowrap px-[14px] py-[9px] text-[13px] font-semibold ${
    active
      ? "border-b-2 border-primary text-primary"
      : "border-b-2 border-transparent text-faint"
  }`;
}

function EsSection({ section }: { section: EsDisplaySection }) {
  return (
    <div className="flex flex-col gap-[13px]">
      <div className="text-[12px] font-bold text-ink">{section.title}</div>
      {section.fields.map((field, index) => (
        <div key={index}>
          <div className="mb-[3px] text-[11px] font-semibold text-faint">
            {field.label}
          </div>
          {field.kind === "text" ? (
            <div className="leading-[1.75] text-body">{field.value}</div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {field.values.map((value) => (
                <span
                  key={value}
                  className="whitespace-nowrap rounded-pill bg-primary-soft px-2.5 py-1 text-[11.5px] font-semibold text-primary"
                >
                  {value}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function EsTab({ detail }: { detail: ApplicantDetail }) {
  const es = detail.es;

  if (!es || es.sections.length === 0) {
    return (
      <div className="px-6 pt-[18px] pb-7 text-[13px] text-muted">
        エントリーシートはまだ提出されていません。
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[18px] px-6 pt-[18px] pb-7 text-[13px]">
      <div className="rounded-control border border-line bg-note px-[13px] py-2.5 text-[11.5px] leading-[1.6] text-muted">
        {es.submitted
          ? "応募者が提出したエントリーシートです。"
          : "下書き（未提出）の内容です。"}
      </div>
      {es.sections.map((section, index) => (
        <EsSection key={index} section={section} />
      ))}
    </div>
  );
}

function TranscriptRow({
  line,
  applicantInitial,
}: {
  line: TranscriptLine;
  applicantInitial: string;
}) {
  const isAssistant = line.role === "assistant";

  return (
    <div className="flex gap-2.5">
      <span
        className={`grid size-7 flex-none place-items-center rounded-full text-[10px] font-bold ${
          isAssistant ? "bg-primary text-white" : "bg-avatar text-avatar-ink"
        }`}
      >
        {isAssistant ? "AI" : applicantInitial}
      </span>
      <div>
        <div className="mb-[3px] text-[10.5px] text-faint">
          {line.at} ・ {isAssistant ? "AI面接官" : "応募者"}
        </div>
        <div
          className={`rounded-[4px_12px_12px_12px] border px-[13px] py-2.5 text-[12.5px] leading-[1.7] ${
            isAssistant
              ? "border-bubble-line bg-bubble"
              : "border-bubble-line-self bg-primary-soft"
          }`}
        >
          {line.text}
        </div>
      </div>
    </div>
  );
}

function LogTab({
  detail,
  applicantInitial,
}: {
  detail: ApplicantDetail;
  applicantInitial: string;
}) {
  const log = detail.log;

  if (log.lines.length === 0) {
    return (
      <div className="px-6 pt-[18px] pb-7 text-[13px] text-muted">
        まだ面接は行われていません。面接が実施されると、ここに発話ログが時系列で表示されます。
      </div>
    );
  }

  return (
    <div className="px-6 pt-[18px] pb-7">
      {log.meta && (
        <div className="mb-[14px] whitespace-nowrap text-[11.5px] text-muted">
          {log.meta}
        </div>
      )}
      <div className="flex flex-col gap-[14px]">
        {log.lines.map((line, index) => (
          <TranscriptRow
            key={index}
            line={line}
            applicantInitial={applicantInitial}
          />
        ))}
      </div>
    </div>
  );
}

export function ApplicantDrawer({
  applicant,
  tab,
  onTabChange,
  onRequestDelete,
  onClose,
}: Props) {
  // 取得結果に応募者IDを持たせ、現在の applicant.id と一致するときだけ表示する。
  // 別の応募者に切り替わった直後は「読み込み中」に自然に戻る（同期リセット不要）。
  const [result, setResult] = useState<{
    forId: string;
    detail: ApplicantDetail | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getApplicantDetailAction(applicant.id)
      .then((detail) => {
        if (active) setResult({ forId: applicant.id, detail, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setResult({
            forId: applicant.id,
            detail: null,
            error:
              cause instanceof Error
                ? cause.message
                : "詳細の取得に失敗しました。",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [applicant.id]);

  const ready = result !== null && result.forId === applicant.id;
  const detail = ready ? result.detail : null;
  const error = ready ? result.error : null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-[rgba(18,24,42,0.42)]"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="h-full w-[520px] max-w-[92vw] animate-fadein-drawer overflow-y-auto bg-surface shadow-drawer"
      >
        <div className="px-6 pt-5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-[11px]">
              <span className="grid size-[38px] place-items-center rounded-full bg-avatar text-[13px] font-bold text-avatar-ink">
                {applicant.fullName.slice(0, 1)}
              </span>
              <div>
                <div className="text-[16px] font-bold">
                  {applicant.fullName}
                </div>
                <div className="whitespace-nowrap text-[11.5px] text-muted">
                  面接予定 {applicant.scheduledLabel}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer text-[17px] text-fainter"
            >
              ✕
            </button>
          </div>

          <div className="mt-4 flex gap-0.5 border-b border-line">
            <button
              type="button"
              onClick={() => onTabChange("es")}
              className={tabClass(tab === "es")}
            >
              エントリーシート
            </button>
            <button
              type="button"
              onClick={() => onTabChange("log")}
              className={tabClass(tab === "log")}
            >
              発話ログ
            </button>
          </div>
        </div>

        {error ? (
          <div className="px-6 pt-[18px] pb-7 text-[13px] text-danger">
            {error}
          </div>
        ) : detail === null ? (
          <div className="px-6 pt-[18px] pb-7 text-[13px] text-faint">
            読み込み中…
          </div>
        ) : tab === "es" ? (
          <EsTab detail={detail} />
        ) : (
          <LogTab
            detail={detail}
            applicantInitial={applicant.fullName.slice(0, 1)}
          />
        )}

        {/* 破壊操作なので、対象を確認できるドロワーの末尾にだけ置く（一覧には出さない）。 */}
        <div className="border-t border-line px-6 py-5">
          <button
            type="button"
            onClick={onRequestDelete}
            className="cursor-pointer whitespace-nowrap rounded-control border border-danger/40 bg-surface px-4 py-2.5 text-[12.5px] font-semibold text-danger"
          >
            この応募者を削除
          </button>
          <p className="mt-2 text-[11.5px] leading-[1.7] text-muted">
            エントリーシート・発話ログ・発行済みURLもすべて削除されます。元に戻せません。
          </p>
        </div>
      </div>
    </div>
  );
}
