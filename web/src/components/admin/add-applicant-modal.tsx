"use client";

import { useState } from "react";

export type NewApplicantInput = {
  fullName: string;
  date: string;
  time: string;
};

type Props = {
  /** 送信中は二重送信を防ぐためボタンを無効化する。 */
  pending: boolean;
  onSubmit: (input: NewApplicantInput) => void;
  onClose: () => void;
};

const INPUT_CLASS =
  "rounded-control border border-field px-3 py-[11px] text-[13.5px] text-ink outline-none";

/** date/time 入力が受け付ける JST の今日（YYYY-MM-DD）。 */
function todayInJst(): string {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function AddApplicantModal({ pending, onSubmit, onClose }: Props) {
  const [fullName, setFullName] = useState("");
  // モーダルは開いたときにだけ描画されるので、初期値をクライアントで決めてよい。
  const [date, setDate] = useState(todayInJst);
  const [time, setTime] = useState("14:00");

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(18,24,42,0.42)] p-5"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-[420px] animate-fadein rounded-modal bg-surface shadow-modal"
      >
        <div className="flex items-center justify-between px-6 pt-[22px]">
          <div className="text-[16px] font-bold">応募者を追加</div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer text-[17px] text-fainter"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-[15px] px-6 pt-4 pb-[22px]">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="applicant-name"
              className="text-[12px] font-semibold text-body"
            >
              氏名 <span className="text-danger">*</span>
            </label>
            <input
              id="applicant-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="例：山田 太郎"
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="applicant-date"
              className="text-[12px] font-semibold text-body"
            >
              面接開始予定時刻 <span className="text-danger">*</span>
            </label>
            <div className="flex gap-2">
              <input
                id="applicant-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={`flex-1 ${INPUT_CLASS}`}
              />
              <input
                type="time"
                // 15分刻み。ブラウザの候補リストがその粒度で並ぶ。
                step={900}
                aria-label="面接開始予定 時刻"
                value={time}
                onChange={(event) => setTime(event.target.value)}
                className={`w-[116px] ${INPUT_CLASS}`}
              />
            </div>
          </div>

          <div className="rounded-control border border-line bg-note px-[13px] py-[11px] text-[11.5px] leading-[1.7] text-muted">
            追加すると、ES記入用URLと面接用URLが自動発行されます。URLは推測不能なトークンを含み、URLを知っている人のみアクセスできます。
          </div>

          <div className="mt-0.5 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer whitespace-nowrap rounded-control border border-field bg-surface px-4 py-2.5 text-[13px] font-semibold text-body"
            >
              キャンセル
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => onSubmit({ fullName, date, time })}
              className="cursor-pointer whitespace-nowrap rounded-control bg-primary px-[18px] py-2.5 text-[13px] font-semibold text-white disabled:cursor-default disabled:opacity-60"
            >
              {pending ? "発行中…" : "追加してURLを発行"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
