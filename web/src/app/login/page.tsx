import { LoginForm } from "./login-form";

export const metadata = {
  title: "ログイン | 面接AI",
};

export default async function LoginPage({
  searchParams,
}: {
  // Next.js 16 では searchParams は Promise
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-5">
      <div className="w-[400px] max-w-full rounded-panel border border-line bg-surface px-8 py-9 shadow-card">
        <div className="mb-7 flex flex-col items-center gap-3">
          <span className="grid size-9 place-items-center rounded-[9px] bg-primary text-[15px] font-bold text-white">
            面
          </span>
          <div className="text-center">
            <div className="text-[17px] font-bold">面接AI</div>
            <div className="mt-1 text-[12px] text-muted">
              採用担当者向け管理画面
            </div>
          </div>
        </div>

        <LoginForm next={next ?? "/admin"} />

        <p className="mt-6 text-center text-[11.5px] leading-[1.7] text-faint">
          アカウントは管理者が発行します。
          <br />
          ログインできない場合は社内の担当者にお問い合わせください。
        </p>
      </div>
    </div>
  );
}
