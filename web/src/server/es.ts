import "server-only";

import {
  draftFromData,
  emptyDraft,
  type EsDraft,
} from "@/lib/es-form";
import { requireAccessToken, requireEsDraft } from "@/lib/input-validation";
import { getServiceClient } from "@/lib/supabase/server";
import { generateAccessToken } from "@/lib/tokens";

/**
 * 応募者側のデータアクセスは、すべてこのサーバーモジュールを通す。
 * RLS は全拒否なので、ここで secret キーを使い、その手前でトークンを検証する。
 */

export type EsAccess =
  | { status: "invalid" }
  | { status: "submitted"; applicantName: string }
  | { status: "editable"; applicantName: string; draft: EsDraft };

/** 画面B の初期表示用。トークンから応募者・下書き・提出状態を解決する。 */
export async function resolveEsAccess(token: string): Promise<EsAccess> {
  const supabase = getServiceClient();

  const { data: tokenRow } = await supabase
    .from("access_tokens")
    .select("applicant_id, revoked_at, expires_at, applicants(full_name)")
    .eq("token", token)
    .eq("kind", "es")
    .maybeSingle();

  if (!tokenRow) return { status: "invalid" };

  const applicantName = tokenRow.applicants?.full_name ?? "";

  // 提出済み（無効化済み）なら記入させない
  if (tokenRow.expires_at && new Date(tokenRow.expires_at).getTime() <= Date.now()) {
    return { status: "invalid" };
  }
  if (tokenRow.revoked_at) return { status: "submitted", applicantName };

  const { data: es } = await supabase
    .from("es_responses")
    .select("data_jsonb")
    .eq("applicant_id", tokenRow.applicant_id)
    .maybeSingle();

  return {
    status: "editable",
    applicantName,
    draft: es ? draftFromData(es.data_jsonb) : emptyDraft(),
  };
}

/** 記入中トークンであることを確認し、応募者IDを返す。無効なら例外。 */
async function requireEditableEs(token: string): Promise<string> {
  const supabase = getServiceClient();
  const { data } = await supabase
    .from("access_tokens")
    .select("applicant_id, revoked_at, expires_at")
    .eq("token", token)
    .eq("kind", "es")
    .maybeSingle();

  if (
    !data ||
    data.revoked_at ||
    (data.expires_at && new Date(data.expires_at).getTime() <= Date.now())
  ) {
    throw new Error("このエントリーシートは受付できません（URLが無効か、提出済みです）。");
  }
  return data.applicant_id;
}

/** 下書きを保存する（提出はしない）。 */
export async function saveEsDraft(tokenValue: unknown, draftValue: unknown): Promise<void> {
  const token = requireAccessToken(tokenValue);
  const draft = requireEsDraft(draftValue);
  const applicantId = await requireEditableEs(token);
  const supabase = getServiceClient();

  const { error } = await supabase.from("es_responses").upsert(
    {
      applicant_id: applicantId,
      // EsDraft は JSON そのまま保存する（data_jsonb の中身 = EsDraft の形）
      data_jsonb: draft as unknown as Record<string, unknown>,
    },
    { onConflict: "applicant_id" },
  );

  if (error) throw new Error(`下書きの保存に失敗しました: ${error.message}`);
}

/**
 * ESを確定提出する。保存・ステータス更新・面接トークン発行・ESトークン無効化を
 * DB関数 submit_es で原子的に行う。トークンの検証も関数内で再確認される。
 */
export async function submitEs(tokenValue: unknown, draftValue: unknown): Promise<void> {
  const token = requireAccessToken(tokenValue);
  const draft = requireEsDraft(draftValue, { complete: true });
  const supabase = getServiceClient();

  const { error } = await supabase.rpc("submit_es", {
    p_token: token,
    p_data: draft as unknown as Record<string, unknown>,
    p_iv_token: generateAccessToken(),
  });

  if (error) throw new Error(`提出に失敗しました: ${error.message}`);
}
