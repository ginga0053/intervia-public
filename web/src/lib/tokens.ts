import "server-only";

import { randomBytes } from "node:crypto";
import type { AccessTokenKind } from "./supabase/types";

/**
 * 応募者用URLに埋め込む推測不能なトークン。
 *
 * 32バイト = 256bit（README の要求は 128bit 以上）。base64url なので
 * URL に安全にそのまま載せられ、43文字になる。
 */
export function generateAccessToken(): string {
  return randomBytes(32).toString("base64url");
}

/** トークンURLのパス部分。管理画面の一覧表示にも使う。 */
export function tokenPath(kind: AccessTokenKind, token: string): string {
  return `/${kind}/${token}`;
}

/**
 * 応募者に渡す絶対URL。コピーボタンはこの値を使う。
 * NEXT_PUBLIC_APP_URL は本番でデプロイ先のオリジンに差し替えること。
 */
export function tokenUrl(kind: AccessTokenKind, token: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}${tokenPath(kind, token)}`;
}

/** 一覧に並べたときに崩れないよう、末尾を省略した表示用の文字列。 */
export function truncateToken(
  kind: AccessTokenKind,
  token: string,
  keep = 8,
): string {
  return `/${kind}/${token.slice(0, keep)}…`;
}
