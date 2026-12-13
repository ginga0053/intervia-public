"use server";

import { revalidatePath } from "next/cache";
import type { ApplicantDetail } from "@/lib/applicant-detail";
import {
  createApplicant,
  deleteApplicant,
  type CreateApplicantInput,
} from "@/server/applicants";
import { getApplicantDetail } from "@/server/applicant-detail";
import { getRecruiter } from "@/server/auth";

/**
 * Server Action は UI を経由せず直接 POST でも呼び出せるため、
 * proxy.ts のリダイレクトだけでは守れない。ここで必ず認可を確認する。
 */
export async function addApplicantAction(input: CreateApplicantInput) {
  const recruiter = await getRecruiter();
  if (!recruiter) {
    throw new Error("この操作にはログインが必要です。");
  }

  await createApplicant(input);
  revalidatePath("/admin");
}

/**
 * 応募者とその配下データ（ES・発話ログ・発行済みURL）を完全に削除する。
 * 取り返しがつかない操作なので、追加と同様にここで認可を確認する。
 */
export async function deleteApplicantAction(applicantId: string) {
  const recruiter = await getRecruiter();
  if (!recruiter) {
    throw new Error("この操作にはログインが必要です。");
  }

  await deleteApplicant(applicantId);
  revalidatePath("/admin");
}

/**
 * ドロワーを開いたときに、対象応募者のES内容・発話ログを取得する。
 * 応募者の機微情報を返すので、採用担当者の認可を必ず確認する。
 */
export async function getApplicantDetailAction(
  applicantId: string,
): Promise<ApplicantDetail> {
  const recruiter = await getRecruiter();
  if (!recruiter) {
    throw new Error("この操作にはログインが必要です。");
  }

  return getApplicantDetail(applicantId);
}
