"use client";

import { isInterviewRevoked, type ApplicantListItem } from "@/lib/applicants";
import { StatusBadge } from "./status-badge";
import { TokenUrlCell } from "./token-url-cell";

/** 6列の共通グリッド定義。ヘッダー行と各行で必ず一致させること。 */
const GRID =
  "grid grid-cols-[170px_140px_110px_minmax(0,1fr)_minmax(0,1fr)_88px]";

const COLUMNS = [
  "氏名",
  "面接開始予定",
  "ステータス",
  "ES記入URL",
  "面接URL",
  "",
];

type Props = {
  applicants: ApplicantListItem[];
  /** 0件のときの文言。絞り込み結果が0件の場合など、未登録以外の理由を出し分ける。 */
  emptyLabel?: string;
  onOpenDetail: (applicant: ApplicantListItem) => void;
};

const DEFAULT_EMPTY_LABEL =
  "応募者がまだ登録されていません。「＋ 応募者を追加」から登録してください。";

export function ApplicantTable({
  applicants,
  emptyLabel,
  onOpenDetail,
}: Props) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <div
        className={`${GRID} border-b border-line bg-thead px-5 py-3 text-[11.5px] font-semibold text-faint`}
      >
        {COLUMNS.map((column, index) => (
          <span key={index}>{column}</span>
        ))}
      </div>

      {applicants.length === 0 && (
        <div className="px-5 py-10 text-center text-[12.5px] text-faint">
          {emptyLabel ?? DEFAULT_EMPTY_LABEL}
        </div>
      )}

      {applicants.map((applicant, index) => (
        <div
          key={applicant.id}
          className={`${GRID} items-center px-5 py-[13px] ${
            index < applicants.length - 1 ? "border-b border-line-soft" : ""
          } ${index === 0 ? "bg-row-highlight" : ""}`}
        >
          <span className="text-[13px] font-semibold">{applicant.fullName}</span>
          <span className="whitespace-nowrap text-[13px] text-body">
            {applicant.scheduledLabel}
          </span>
          <span>
            <StatusBadge status={applicant.status} />
          </span>
          {/* ES記入URLは応募者の追加時点で必ず発行される */}
          <span className="flex items-center gap-1.5">
            <TokenUrlCell link={applicant.es} />
          </span>
          {/* 面接URLはES提出後に発行され、面接完了時に無効化される */}
          <span className="flex items-center gap-1.5">
            <TokenUrlCell
              link={applicant.iv}
              emptyLabel={
                isInterviewRevoked(applicant)
                  ? "面接済（無効化）"
                  : "ES提出後に発行"
              }
            />
          </span>
          <span className="text-right">
            <button
              type="button"
              onClick={() => onOpenDetail(applicant)}
              className="cursor-pointer whitespace-nowrap text-[12.5px] font-semibold text-primary"
            >
              詳細 →
            </button>
          </span>
        </div>
      ))}
    </div>
  );
}
