/**
 * 応募者一覧のビューモデルと表示用の定数。
 *
 * このファイルはクライアントコンポーネントから import されるため、
 * server-only なモジュール（Supabase クライアント等）を持ち込まないこと。
 * データ取得は src/server/applicants.ts 側にある。
 */

import type { ApplicantStatus } from "./supabase/types";

export type { ApplicantStatus };

/** 表示用の短縮パスと、コピー用の絶対URLの組。 */
export type TokenLink = {
  /** 一覧に出す短縮表示（例: /es/a8f3k2mq…） */
  display: string;
  /** クリップボードにコピーする絶対URL */
  url: string;
};

export type ApplicantListItem = {
  id: string;
  fullName: string;
  /** 面接開始予定の表示文字列（JST）。未設定なら "—"。 */
  scheduledLabel: string;
  status: ApplicantStatus;
  /** ES記入URL。応募者の追加時点で必ず発行される。 */
  es: TokenLink;
  /** 面接URL。ES提出前は未発行、面接完了後は無効化されるため null。 */
  iv: TokenLink | null;
};

export const STATUS_LABEL: Record<ApplicantStatus, string> = {
  unsubmitted: "ES未提出",
  submitted: "ES提出済",
  scheduled: "面接予定",
  done: "面接完了",
};

/**
 * ステータスバッジの配色。README「ステータスバッジ配色」準拠。
 * 文字色 / 背景色ともに @theme のトークンを参照する。
 */
export const STATUS_BADGE_CLASS: Record<ApplicantStatus, string> = {
  submitted: "text-st-submitted bg-st-submitted-bg",
  scheduled: "text-st-scheduled bg-st-scheduled-bg",
  unsubmitted: "text-st-unsubmitted bg-st-unsubmitted-bg",
  done: "text-st-done bg-st-done-bg",
};

/** 一覧のステータス絞り込み。"all" はフィルタなし。 */
export type StatusFilter = ApplicantStatus | "all";

/** プルダウンの並び。MVP未使用の scheduled は候補に出さない。 */
export const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "すべて" },
  { value: "unsubmitted", label: STATUS_LABEL.unsubmitted },
  { value: "submitted", label: STATUS_LABEL.submitted },
  { value: "done", label: STATUS_LABEL.done },
];

/**
 * 氏名の部分一致とステータスで絞り込む。
 * 氏名は全角スペース入りで登録されることがあるため、空白を無視して比較する。
 */
export function filterApplicants(
  applicants: ApplicantListItem[],
  query: string,
  status: StatusFilter,
): ApplicantListItem[] {
  const needle = query.replace(/[\s　]/g, "").toLowerCase();

  return applicants.filter((applicant) => {
    if (status !== "all" && applicant.status !== status) return false;
    if (!needle) return true;
    return applicant.fullName
      .replace(/[\s　]/g, "")
      .toLowerCase()
      .includes(needle);
  });
}

/**
 * 面接URLが null の理由が「無効化済み」か「未発行」かを判別する。
 * true  → 面接完了により無効化（「面接済（無効化）」）
 * false → ES未提出のため未発行（「ES提出後に発行」）
 */
export function isInterviewRevoked(applicant: ApplicantListItem): boolean {
  return applicant.iv === null && applicant.status !== "unsubmitted";
}
