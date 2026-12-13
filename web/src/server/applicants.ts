import "server-only";

import type { ApplicantListItem, TokenLink } from "@/lib/applicants";
import { getServiceClient } from "@/lib/supabase/server";
import type { AccessTokenKind } from "@/lib/supabase/types";
import { generateAccessToken, tokenUrl, truncateToken } from "@/lib/tokens";

/** timestamptz → "7/18 (土) 10:00"（JST）。 */
function formatScheduled(iso: string | null): string {
  if (!iso) return "—";

  const parts = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(new Date(iso));

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return `${get("month")}/${get("day")} (${get("weekday")}) ${get("hour")}:${get("minute")}`;
}

/**
 * 管理画面の「2026-07-22」「14:00」入力を JST の timestamptz に変換する。
 * 形式が不正な場合は null を返し、予定なしとして扱う。
 */
function toScheduledAt(date: string, time: string): string | null {
  const dateMatch = date.trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  const timeMatch = time.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!dateMatch || !timeMatch) return null;

  const [, year, month, day] = dateMatch;
  const [, hour, minute] = timeMatch;
  const pad = (v: string) => v.padStart(2, "0");

  // +09:00 を明示して JST として解釈させる（サーバーのTZに依存させない）
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${minute}:00+09:00`;
}

function toTokenLink(kind: AccessTokenKind, token: string): TokenLink {
  return {
    display: truncateToken(kind, token),
    url: tokenUrl(kind, token),
  };
}

type TokenRow = {
  kind: AccessTokenKind;
  token: string;
  revoked_at: string | null;
};

export async function listApplicants(): Promise<ApplicantListItem[]> {
  const supabase = getServiceClient();

  const { data, error } = await supabase
    .from("applicants")
    .select(
      "id, full_name, scheduled_at, status, created_at, access_tokens(kind, token, revoked_at)",
    )
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`応募者一覧の取得に失敗しました: ${error.message}`);
  }

  return (data ?? []).map((row) => {
    const tokens = (row.access_tokens ?? []) as TokenRow[];
    const active = (kind: AccessTokenKind) =>
      tokens.find((t) => t.kind === kind && t.revoked_at === null);
    const issued = (kind: AccessTokenKind) =>
      tokens.find((t) => t.kind === kind);

    // ESトークンは提出時に失効するが、URL自体は「提出済み」画面として生き続ける。
    // 失効を理由に隠すと提出済み・面接完了の応募者が「（未発行）」に見えてしまうため、
    // 失効の有無に関わらず発行済みのトークンを出す。
    const es = issued("es");
    const iv = active("iv");

    return {
      id: row.id,
      fullName: row.full_name,
      scheduledLabel: formatScheduled(row.scheduled_at),
      status: row.status,
      // ES用トークンは追加時に必ず発行されるが、DB上は null になり得るため保険を置く
      es: es
        ? toTokenLink("es", es.token)
        : { display: "（未発行）", url: "" },
      iv: iv ? toTokenLink("iv", iv.token) : null,
    };
  });
}

export type CreateApplicantInput = {
  fullName: string;
  date: string;
  time: string;
};

/**
 * 応募者を追加し、ES記入用トークンを同時に発行する。
 * 面接用トークンはES提出時に発行するため、ここでは作らない。
 */
export async function createApplicant(input: CreateApplicantInput) {
  const supabase = getServiceClient();

  const { data: applicant, error: applicantError } = await supabase
    .from("applicants")
    .insert({
      full_name: input.fullName.trim() || "新規 応募者",
      gender: null,
      birth_date: null,
      scheduled_at: toScheduledAt(input.date, input.time),
    })
    .select("id")
    .single();

  if (applicantError || !applicant) {
    throw new Error(`応募者の追加に失敗しました: ${applicantError?.message}`);
  }

  const { error: tokenError } = await supabase.from("access_tokens").insert({
    applicant_id: applicant.id,
    kind: "es",
    token: generateAccessToken(),
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    used_at: null,
    revoked_at: null,
  });

  if (tokenError) {
    // トークンが発行できないと応募者にESを渡せない。中途半端な行を残さないよう
    // 巻き戻す（この時点では子レコードが無いので通常の delete で消える）。
    // TODO: 本来は1つのDB関数にまとめてトランザクションで担保したい。
    await supabase.from("applicants").delete().eq("id", applicant.id);
    throw new Error(`ES用トークンの発行に失敗しました: ${tokenError.message}`);
  }

  return applicant.id;
}

/**
 * 応募者を完全に削除する。トークン・ES・面接セッション・発話ログも cascade で消える。
 *
 * 素の delete は追記専用トリガーに弾かれるため（発話ログが1件でもあると必ず失敗する）、
 * 唯一の削除経路である purge_applicant() を通す。詳細は
 * supabase/migrations/0002_allow_applicant_purge.sql を参照。
 */
export async function deleteApplicant(applicantId: string) {
  const supabase = getServiceClient();

  const { error } = await supabase.rpc("purge_applicant", {
    target: applicantId,
  });

  if (error) {
    throw new Error(`応募者の削除に失敗しました: ${error.message}`);
  }
}
