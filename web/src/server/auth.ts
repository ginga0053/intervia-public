import "server-only";

import { redirect } from "next/navigation";
import { createAuthClient } from "@/lib/supabase/auth-server";

/**
 * ログイン中の採用担当者を返す。未ログインなら null。
 *
 * getSession() ではなく getUser() を使うこと。getSession() は Cookie の中身を
 * そのまま信じるだけで JWT を検証しないため、サーバー側の認可判断には使えない。
 */
export async function getRecruiter() {
  const supabase = await createAuthClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;
  return user;
}

/**
 * 認証を必須にする。未ログインなら /login へ送る。
 *
 * proxy.ts でも同じ判定をしているが、そちらだけに頼らないこと。Server Action は
 * UI を経由せず直接 POST でも呼べるため、データを触る側でも必ず検証する。
 */
export async function requireRecruiter() {
  const user = await getRecruiter();
  if (!user) redirect("/login");
  return user;
}
