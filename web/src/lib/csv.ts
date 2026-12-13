/**
 * 応募者一覧のCSV出力。
 *
 * 出力先は採用担当者のExcel。Excelは UTF-8 のBOMが無いと日本語を文字化けさせ、
 * 改行も CRLF でないと行がずれるため、両方に合わせる。
 */

import {
  STATUS_LABEL,
  isInterviewRevoked,
  type ApplicantListItem,
} from "./applicants";

const HEADER = [
  "氏名",
  "面接開始予定",
  "ステータス",
  "ES記入URL",
  "面接URL",
] as const;

/** RFC4180準拠のエスケープ。カンマ・引用符・改行を含む値だけ引用符で囲む。 */
function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 面接URLは未発行・無効化で null になるので、理由が分かる文言に落とす。 */
function interviewCell(applicant: ApplicantListItem): string {
  if (applicant.iv) return applicant.iv.url;
  return isInterviewRevoked(applicant) ? "面接済（無効化）" : "ES提出後に発行";
}

export function buildApplicantsCsv(applicants: ApplicantListItem[]): string {
  const rows = applicants.map((applicant) => [
    applicant.fullName,
    applicant.scheduledLabel,
    STATUS_LABEL[applicant.status],
    applicant.es.url,
    interviewCell(applicant),
  ]);

  return [HEADER, ...rows]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");
}

/** 応募者一覧_20260729.csv */
export function csvFileName(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(now)
    .filter((p) => p.type !== "literal")
    .map((p) => p.value);

  return `応募者一覧_${parts.join("")}.csv`;
}

/** ブラウザにCSVをダウンロードさせる。BOM付きUTF-8。 */
export function downloadCsv(fileName: string, csv: string): void {
  const blob = new Blob([`﻿${csv}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
