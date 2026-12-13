import { AdminScreen } from "@/components/admin/admin-screen";
import { listApplicants } from "@/server/applicants";
import { requireRecruiter } from "@/server/auth";

export const metadata = {
  title: "応募者管理 | 面接AI",
};

// 応募者一覧は常に最新を出す（ビルド時のプリレンダー対象にしない）。
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // proxy.ts でも弾いているが、データを読む手前でも必ず確認する
  const recruiter = await requireRecruiter();
  const applicants = await listApplicants();

  return (
    <AdminScreen
      applicants={applicants}
      userLabel={recruiter.email ?? "採用担当"}
    />
  );
}
