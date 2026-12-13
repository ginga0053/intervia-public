import { NextResponse } from "next/server";
import { InputValidationError } from "@/lib/input-validation";
import { createRealtimeSession } from "@/server/interview";

const MAX_REQUEST_BYTES = 2048;

/**
 * Realtime のエフェメラルトークンを発行する。認可は面接トークン（body.token）の
 * 検証のみ（応募者側はログイン無し）。本番APIキーはサーバーに留まり、クライアントへは
 * 短命トークンだけを返す。
 */
export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return NextResponse.json({ error: "リクエストが大きすぎます。" }, { status: 413 });
  }

  let token: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > MAX_REQUEST_BYTES) {
      return NextResponse.json({ error: "リクエストが大きすぎます。" }, { status: 413 });
    }
    ({ token } = JSON.parse(body));
  } catch {
    return NextResponse.json({ error: "不正なリクエストです。" }, { status: 400 });
  }

  if (typeof token !== "string" || !token) {
    return NextResponse.json(
      { error: "面接トークンが指定されていません。" },
      { status: 400 },
    );
  }

  try {
    const session = await createRealtimeSession(token);
    return NextResponse.json(session, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    if (cause instanceof InputValidationError) {
      return NextResponse.json({ error: cause.message }, { status: 400 });
    }
    console.error("Realtime session issuance failed", cause);
    return NextResponse.json(
      { error: "セッションを発行できません。時間を置いて再試行してください。" },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }
}
