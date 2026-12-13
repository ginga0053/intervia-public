import { notFound } from "next/navigation";
import { EsFormScreen } from "@/components/es/es-form-screen";
import { EsSubmittedView } from "@/components/es/es-submitted-view";
import { resolveEsAccess } from "@/server/es";

export const metadata = {
  title: "エントリーシート | 面接AI",
};

// トークンごとに内容が変わるためプリレンダーしない。
export const dynamic = "force-dynamic";

export default async function EsPage({
  params,
}: {
  // Next.js 16 では params は Promise
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const access = await resolveEsAccess(token);

  // 存在しない / 別種のトークンは 404（トークンの有無を推測させない）
  if (access.status === "invalid") notFound();

  if (access.status === "submitted") return <EsSubmittedView />;

  return <EsFormScreen token={token} initialDraft={access.draft} />;
}
