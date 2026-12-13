"use server";

import { appendTranscript, endInterviewSession } from "@/server/interview";

/*
 * 応募者側のアクション。ログインは無く、面接トークンの所持が唯一の認可。
 * 検証は各サーバー関数の内部で行う。
 * セッションの作成は Realtime トークン発行時（/api/realtime/session）に行うため、
 * ここには開始アクションを置かない。
 */

export async function endInterviewAction(token: unknown) {
  await endInterviewSession(token);
}

/** 発話1件を interview_transcripts に追記する（Realtime のイベントから呼ぶ）。 */
export async function appendTranscriptAction(
  token: unknown,
  role: unknown,
  text: unknown,
  startedAtMs: unknown,
) {
  await appendTranscript(token, role, text, startedAtMs);
}
