/**
 * ドロワー（応募者詳細）の表示用モデルと、DBの生データから表示モデルへの
 * 純粋変換。server-only を持ち込まないので、クライアント/サーバー双方から
 * import でき、単体でも検証できる。DBアクセスは src/server/applicant-detail.ts 側。
 */

import { ES_SECTIONS, draftFromData, sectionNavLabel } from "./es-form";

export type EsDisplayField =
  | { kind: "text"; label: string; value: string }
  | { kind: "tags"; label: string; values: string[] };

export type EsDisplaySection = {
  title: string;
  fields: EsDisplayField[];
};

export type EsView = {
  /** true=提出済み / false=下書きのみ。文言の出し分けに使う。 */
  submitted: boolean;
  sections: EsDisplaySection[];
} | null;

export type TranscriptLine = {
  role: "assistant" | "applicant";
  /** セッション開始からの相対時刻（mm:ss）。 */
  at: string;
  text: string;
};

export type LogView = {
  /** "7/18 10:00 開始 ・ 21分04秒 ・ 質問8件" のようなメタ行。面接前は null。 */
  meta: string | null;
  lines: TranscriptLine[];
};

export type ApplicantDetail = {
  es: EsView;
  log: LogView;
};

/** ミリ秒 → mm:ss。 */
export function formatMs(ms: number | null): string {
  if (ms == null) return "--:--";
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** timestamptz → "7/18 10:00"（JST）。 */
export function formatStart(iso: string | null): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === t)?.value ?? "";
  return `${get("month")}/${get("day")} ${get("hour")}:${get("minute")}`;
}

/** ES下書き（data_jsonb）を、セクション単位の表示モデルに変換する。 */
export function buildEsSections(
  data: Record<string, unknown> | null,
): EsDisplaySection[] {
  const draft = draftFromData(data);
  const sections: EsDisplaySection[] = [];

  for (const section of ES_SECTIONS) {
    const fields: EsDisplayField[] = [];

    for (const field of section.fields) {
      if (field.type === "input" || field.type === "area") {
        const value = (draft.text[field.id] ?? "").trim();
        if (value) fields.push({ kind: "text", label: field.label, value });
      } else if (field.type === "seg") {
        const index = draft.choice[field.id];
        const value = index != null ? field.options[index] : undefined;
        if (value) fields.push({ kind: "text", label: field.label, value });
      } else {
        const indices = draft.multi[field.id] ?? [];
        const values = indices
          .map((i) => field.options[i])
          .filter((v): v is string => Boolean(v));
        if (values.length)
          fields.push({ kind: "tags", label: field.label, values });
      }
    }

    // 記入のあるセクションだけ出す
    if (fields.length)
      sections.push({ title: sectionNavLabel(section), fields });
  }

  return sections;
}

/**
 * ES下書き（data_jsonb）を Markdown に変換する。
 * 面接開始時に interview_sessions.es_markdown_snapshot として固定保存し、
 * 本番（フェーズ4）では Realtime API のシステムプロンプトに面接官への
 * コンテキストとして注入する。
 */
export function esToMarkdown(data: Record<string, unknown> | null): string {
  const sections = buildEsSections(data);
  if (sections.length === 0) return "";

  const lines: string[] = [];
  for (const section of sections) {
    lines.push(`## ${section.title}`);
    for (const field of section.fields) {
      const value =
        field.kind === "text" ? field.value : field.values.join(" / ");
      lines.push(`- **${field.label}**: ${value}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

/** セッション情報＋発話行から、発話ログの表示モデルを組み立てる。 */
export function buildLogView(
  session: { started_at: string | null; ended_at: string | null },
  lines: {
    role: "assistant" | "applicant";
    text: string;
    started_at_ms: number | null;
  }[],
): LogView {
  const transcript: TranscriptLine[] = lines.map((line) => ({
    role: line.role,
    at: formatMs(line.started_at_ms),
    text: line.text,
  }));

  const meta: string[] = [];
  if (session.started_at) meta.push(`${formatStart(session.started_at)} 開始`);
  if (session.started_at && session.ended_at) {
    const durationMs =
      new Date(session.ended_at).getTime() -
      new Date(session.started_at).getTime();
    meta.push(formatMs(durationMs).replace(":", "分") + "秒");
  }
  const questionCount = transcript.filter((l) => l.role === "assistant").length;
  if (questionCount) meta.push(`質問${questionCount}件`);

  return {
    meta: meta.length ? meta.join(" ・ ") : null,
    lines: transcript,
  };
}
