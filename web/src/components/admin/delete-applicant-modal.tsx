"use client";

import type { ApplicantListItem } from "@/lib/applicants";

type Props = {
  applicant: ApplicantListItem;
  /** 削除中は二重送信を防ぐためボタンを無効化し、閉じる操作も止める。 */
  pending: boolean;
  /** 削除に失敗したときの文言。ドロワーの裏に隠れないようここに出す。 */
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

export function DeleteApplicantModal({
  applicant,
  pending,
  error,
  onConfirm,
  onClose,
}: Props) {
  return (
    <div
      onClick={pending ? undefined : onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(18,24,42,0.42)] p-5"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-[420px] animate-fadein rounded-modal bg-surface shadow-modal"
      >
        <div className="flex items-center justify-between px-6 pt-[22px]">
          <div className="text-[16px] font-bold">応募者を削除</div>
          <button
            type="button"
            onClick={onClose}
            disabled={pending}
            className="cursor-pointer text-[17px] text-fainter disabled:cursor-default disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-[15px] px-6 pt-4 pb-[22px]">
          <div className="text-[13px] leading-[1.8] text-body">
            <span className="font-bold text-ink">{applicant.fullName}</span>
            さんを削除します。
          </div>

          <div className="rounded-control border border-danger/30 bg-danger-soft px-[13px] py-[11px] text-[11.5px] leading-[1.8] text-danger">
            以下がすべて削除され、元に戻すことはできません。
            <ul className="mt-1.5 list-disc pl-4">
              <li>エントリーシートの回答</li>
              <li>面接の発話ログ</li>
              <li>発行済みのES記入URL・面接URL</li>
            </ul>
          </div>

          {error && (
            <div className="rounded-control border border-danger/30 bg-danger-soft px-[13px] py-2.5 text-[12.5px] text-danger">
              {error}
            </div>
          )}

          <div className="mt-0.5 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className="cursor-pointer whitespace-nowrap rounded-control border border-field bg-surface px-4 py-2.5 text-[13px] font-semibold text-body disabled:cursor-default disabled:opacity-60"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={pending}
              className="cursor-pointer whitespace-nowrap rounded-control bg-danger px-[18px] py-2.5 text-[13px] font-semibold text-white disabled:cursor-default disabled:opacity-60"
            >
              {pending ? "削除中…" : "削除する"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
