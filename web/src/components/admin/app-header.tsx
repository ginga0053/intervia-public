"use client";

import { logoutAction } from "@/app/login/actions";

const NAV_ITEMS = [{ label: "応募者", active: true }];

/** 管理画面の共通ヘッダー（高さ58px）。 */
export function AppHeader({ userLabel }: { userLabel: string }) {
  return (
    <header className="flex h-[58px] items-center justify-between border-b border-line px-7">
      <div className="flex items-center gap-7">
        <div className="flex items-center gap-[9px] text-[15px] font-bold">
          <span className="grid size-[26px] place-items-center rounded-[7px] bg-primary text-[12px] font-bold text-white">
            面
          </span>
          面接AI
        </div>
        <nav className="flex gap-1 text-[13px]">
          {NAV_ITEMS.map((item) => (
            <span
              key={item.label}
              className={
                item.active
                  ? "rounded-[7px] bg-primary-soft px-3 py-1.5 font-semibold text-primary"
                  : "rounded-[7px] px-3 py-1.5 text-muted"
              }
            >
              {item.label}
            </span>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-2.5 whitespace-nowrap text-[12.5px] text-muted">
        <span className="max-w-[200px] overflow-hidden text-ellipsis">
          {userLabel}
        </span>
        <span className="grid size-[30px] place-items-center rounded-full bg-avatar text-[11px] font-semibold text-avatar-ink">
          {userLabel.slice(0, 1).toUpperCase()}
        </span>
        <form action={logoutAction}>
          <button
            type="submit"
            className="cursor-pointer whitespace-nowrap rounded-[7px] border border-field bg-surface px-2.5 py-1.5 text-[11.5px] font-semibold text-body"
          >
            ログアウト
          </button>
        </form>
      </div>
    </header>
  );
}
