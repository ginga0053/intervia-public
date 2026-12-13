import {
  ES_SECTIONS,
  firstIncompleteStep,
  type EsDraft,
  type EsField,
} from "./es-form";

const ACCESS_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const MAX_DRAFT_BYTES = 64 * 1024;
const MAX_TRANSCRIPT_CHARS = 10_000;

export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireAccessToken(value: unknown): string {
  if (typeof value !== "string" || !ACCESS_TOKEN_PATTERN.test(value)) {
    throw new InputValidationError("アクセストークンの形式が不正です。");
  }
  return value;
}

function fieldMap(): Map<string, EsField> {
  return new Map(
    ES_SECTIONS.flatMap((section) => section.fields).map((field) => [field.id, field]),
  );
}

const FIELDS = fieldMap();

export function requireEsDraft(
  value: unknown,
  options: { complete?: boolean } = {},
): EsDraft {
  if (!isRecord(value) || !isRecord(value.text) || !isRecord(value.choice) || !isRecord(value.multi)) {
    throw new InputValidationError("エントリーシートの形式が不正です。");
  }

  if (Buffer.byteLength(JSON.stringify(value), "utf8") > MAX_DRAFT_BYTES) {
    throw new InputValidationError("エントリーシートのデータが大きすぎます。");
  }

  const draft: EsDraft = { text: {}, choice: {}, multi: {} };

  for (const [id, raw] of Object.entries(value.text)) {
    const field = FIELDS.get(id);
    if (!field || (field.type !== "input" && field.type !== "area") || typeof raw !== "string") {
      throw new InputValidationError("エントリーシートに不正な項目があります。");
    }
    const max = field.type === "area" ? field.max : 500;
    if (raw.length > max) {
      throw new InputValidationError(`「${field.label}」は${max}文字以内で入力してください。`);
    }
    draft.text[id] = raw;
  }

  for (const [id, raw] of Object.entries(value.choice)) {
    const field = FIELDS.get(id);
    if (!field || field.type !== "seg" || !Number.isInteger(raw) || (raw as number) < 0 || (raw as number) >= field.options.length) {
      throw new InputValidationError("エントリーシートの選択値が不正です。");
    }
    draft.choice[id] = raw as number;
  }

  for (const [id, raw] of Object.entries(value.multi)) {
    const field = FIELDS.get(id);
    if (!field || field.type !== "chips" || !Array.isArray(raw)) {
      throw new InputValidationError("エントリーシートの複数選択値が不正です。");
    }
    const indexes = [...new Set(raw)];
    if (indexes.some((item) => !Number.isInteger(item) || (item as number) < 0 || (item as number) >= field.options.length)) {
      throw new InputValidationError("エントリーシートの複数選択値が不正です。");
    }
    draft.multi[id] = indexes as number[];
  }

  if (options.complete && firstIncompleteStep(draft) !== null) {
    throw new InputValidationError("必須項目をすべて入力してください。");
  }

  return draft;
}

export type ValidTranscript = {
  role: "assistant" | "applicant";
  text: string;
  startedAtMs: number;
};

export function requireTranscript(
  role: unknown,
  text: unknown,
  startedAtMs: unknown,
): ValidTranscript {
  if (role !== "assistant" && role !== "applicant") {
    throw new InputValidationError("発話者の値が不正です。");
  }
  if (typeof text !== "string" || text.trim() === "" || text.length > MAX_TRANSCRIPT_CHARS) {
    throw new InputValidationError("発話テキストの長さが不正です。");
  }
  if (!Number.isFinite(startedAtMs) || !Number.isInteger(startedAtMs) || (startedAtMs as number) < 0 || (startedAtMs as number) > 4 * 60 * 60 * 1000) {
    throw new InputValidationError("発話時刻の値が不正です。");
  }
  return { role, text, startedAtMs: startedAtMs as number };
}
