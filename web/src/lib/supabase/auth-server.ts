import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./types";

/**
 * 採用担当者のセッションを扱うクライアント。
 *
 * publishable キーを使い、認証状態は Cookie で持つ。secret キーを使う
 * getServiceClient() とは役割が違うので混同しないこと:
 *   - このファイル      … 「誰がログインしているか」を判定する
 *   - server.ts        … 判定後に実データを読み書きする（RLS迂回）
 */
export async function createAuthClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Component からは Cookie を書けない。
            // セッションの更新は proxy.ts 側が担当するため、ここは無視してよい。
          }
        },
      },
    },
  );
}
