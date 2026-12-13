"use server";

import { saveEsDraft, submitEs } from "@/server/es";

/*
 * 応募者側のアクション。ログインは無く、トークンの所持が唯一の認可。
 * トークンの検証は saveEsDraft / submitEs の内部で行う。
 * これらは UI 外からも POST されうるが、有効なESトークンが無ければ何もできない。
 */

export async function saveEsDraftAction(token: unknown, draft: unknown) {
  await saveEsDraft(token, draft);
}

export async function submitEsAction(token: unknown, draft: unknown) {
  await submitEs(token, draft);
}
