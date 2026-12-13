import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

/*
 * secret キーを使う Supabase クライアント。
 *
 * このキーは RLS を迂回する管理者権限を持つ。全テーブルは RLS 有効・ポリシーなし
 * （＝全拒否）で構成しているため、アプリからのデータアクセスは事実上すべてここを
 * 通る。逆に言うと、このモジュールがクライアントバンドルに混入した時点で全応募者の
 * ESと発話ログが露出する。
 *
 * 先頭の `import "server-only"` は、クライアントコンポーネントからこのファイルが
 * 辿られた場合にビルドを失敗させるためのガード。消さないこと。
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `環境変数 ${name} が設定されていません。web/.env.local を確認してください。`,
    );
  }
  return value;
}

let cached: ReturnType<typeof createClient<Database>> | null = null;

export function getServiceClient() {
  if (cached) return cached;

  cached = createClient<Database>(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );

  return cached;
}
