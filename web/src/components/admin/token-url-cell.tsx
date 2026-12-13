"use client";

import { useEffect, useRef, useState } from "react";
import type { TokenLink } from "@/lib/applicants";

type Props = {
  link: TokenLink | null;
  /** link が null のときに出す文言。null なら空欄のままにする。 */
  emptyLabel?: string;
};

/**
 * トークンURLの表示とクリップボードコピー。
 * 画面には短縮パスを出し、コピーするのは絶対URLの方。
 * コピー後1.4秒だけ「✓ 済」を表示する。
 */
export function TokenUrlCell({ link, emptyLabel }: Props) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  if (link === null) {
    return emptyLabel ? (
      <span className="whitespace-nowrap text-[12px] text-faintest">
        {emptyLabel}
      </span>
    ) : null;
  }

  const { display, url } = link;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // クリップボード権限が無い環境では黙ってフィードバックだけ出す
    }
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1400);
  }

  return (
    <>
      <code
        title={url}
        className="max-w-[150px] overflow-hidden text-ellipsis whitespace-nowrap rounded-[5px] bg-code px-2 py-1 font-mono text-[11px] text-muted"
      >
        {display}
      </code>
      <button
        type="button"
        onClick={handleCopy}
        className="cursor-pointer whitespace-nowrap rounded-[6px] border border-field bg-surface px-[9px] py-[5px] text-[11px] font-semibold text-body"
      >
        {copied ? "✓ 済" : "コピー"}
      </button>
    </>
  );
}
