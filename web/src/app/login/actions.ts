"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAuthClient } from "@/lib/supabase/auth-server";

export type LoginState = { error: string | null };

/** ログイン後の遷移先。オープンリダイレクトを避けるため自サイト内のパスに限る。 */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/admin";
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "メールアドレスとパスワードを入力してください。" };
  }

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // どちらが違うかは伝えない（アカウントの存在有無を推測させないため）
    return { error: "メールアドレスまたはパスワードが正しくありません。" };
  }

  // redirect() は例外を投げて制御を移すので、try/catch の外で呼ぶ
  redirect(safeNext(formData.get("next")));
}

export async function logoutAction() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}
