import "server-only";

import {
  buildEsSections,
  buildLogView,
  type ApplicantDetail,
  type LogView,
} from "@/lib/applicant-detail";
import { getServiceClient } from "@/lib/supabase/server";

/** ドロワー用に、応募者のES内容と発話ログをまとめて取得する。 */
export async function getApplicantDetail(
  applicantId: string,
): Promise<ApplicantDetail> {
  const supabase = getServiceClient();

  const { data: esRow } = await supabase
    .from("es_responses")
    .select("data_jsonb, submitted_at")
    .eq("applicant_id", applicantId)
    .maybeSingle();

  const es = esRow
    ? {
        submitted: esRow.submitted_at != null,
        sections: buildEsSections(esRow.data_jsonb),
      }
    : null;

  // 最新の面接セッションと、その発話ログ（seq順）
  const { data: session } = await supabase
    .from("interview_sessions")
    .select("id, started_at, ended_at, status")
    .eq("applicant_id", applicantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let log: LogView = { meta: null, lines: [] };
  if (session) {
    const { data: rows } = await supabase
      .from("interview_transcripts")
      .select("role, text, started_at_ms")
      .eq("session_id", session.id)
      .order("seq", { ascending: true });
    log = buildLogView(session, rows ?? []);
  }

  return { es, log };
}
