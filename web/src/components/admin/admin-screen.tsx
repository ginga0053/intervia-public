"use client";

import { useMemo, useState, useTransition } from "react";
import {
  addApplicantAction,
  deleteApplicantAction,
} from "@/app/admin/actions";
import {
  STATUS_FILTER_OPTIONS,
  filterApplicants,
  type ApplicantListItem,
  type StatusFilter,
} from "@/lib/applicants";
import { buildApplicantsCsv, csvFileName, downloadCsv } from "@/lib/csv";
import { AppHeader } from "./app-header";
import { ApplicantTable } from "./applicant-table";
import {
  AddApplicantModal,
  type NewApplicantInput,
} from "./add-applicant-modal";
import { ApplicantDrawer, type DrawerTab } from "./applicant-drawer";
import { DeleteApplicantModal } from "./delete-applicant-modal";

type Props = {
  applicants: ApplicantListItem[];
  /** ヘッダーに出すログイン中の担当者（メールアドレス）。 */
  userLabel: string;
};

export function AdminScreen({ applicants, userLabel }: Props) {
  const [addOpen, setAddOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [detail, setDetail] = useState<{
    applicant: ApplicantListItem;
    tab: DrawerTab;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  // 削除の確認モーダル。開いている間だけ対象を持つ。
  const [deleteTarget, setDeleteTarget] = useState<ApplicantListItem | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const visible = useMemo(
    () => filterApplicants(applicants, query, status),
    [applicants, query, status],
  );
  const filtered = visible.length !== applicants.length;

  // 出力対象は「今見えている行」。絞り込んだ結果をそのまま渡せるようにする。
  function handleExportCsv() {
    downloadCsv(csvFileName(), buildApplicantsCsv(visible));
  }

  function handleAdd(input: NewApplicantInput) {
    setError(null);
    startTransition(async () => {
      try {
        await addApplicantAction(input);
        setAddOpen(false);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : "応募者の追加に失敗しました。",
        );
      }
    });
  }

  function handleDelete(applicant: ApplicantListItem) {
    setDeleteError(null);
    startTransition(async () => {
      try {
        await deleteApplicantAction(applicant.id);
        // 一覧から消えた応募者のドロワーを残さない。
        setDeleteTarget(null);
        setDetail(null);
      } catch (cause) {
        setDeleteError(
          cause instanceof Error
            ? cause.message
            : "応募者の削除に失敗しました。",
        );
      }
    });
  }

  return (
    <div className="min-h-screen bg-shell pt-[22px] pb-[60px]">
      <div className="mx-auto max-w-[1180px] px-5">
        <div className="overflow-hidden rounded-panel border border-line bg-surface shadow-card">
          <AppHeader userLabel={userLabel} />

          <div className="bg-canvas px-7 pt-6 pb-[30px]">
            <div className="mb-[18px] flex items-end justify-between">
              <h1 className="text-[20px] font-bold">応募者管理</h1>
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={visible.length === 0}
                  title={
                    filtered ? "絞り込み後の応募者だけを出力します" : undefined
                  }
                  className="cursor-pointer whitespace-nowrap rounded-control border border-field bg-surface px-4 py-[9px] text-[13px] font-semibold text-body disabled:cursor-default disabled:opacity-50"
                >
                  CSV出力
                </button>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="cursor-pointer whitespace-nowrap rounded-control bg-primary px-[18px] py-[9px] text-[13px] font-semibold text-white shadow-primary"
                >
                  ＋ 応募者を追加
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-[14px] rounded-control border border-danger/30 bg-danger-soft px-[13px] py-2.5 text-[12.5px] text-danger">
                {error}
              </div>
            )}

            <div className="mb-[14px] flex items-center gap-2">
              <label className="flex w-[280px] items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-[13px] text-faint focus-within:border-primary">
                🔍
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="氏名で検索"
                  className="w-full bg-transparent text-ink outline-none placeholder:text-faint"
                />
              </label>
              <div className="relative flex items-center gap-1.5 whitespace-nowrap rounded-control border border-line bg-surface px-3 py-2 text-[12.5px] text-body">
                ステータス：
                {/* 見た目はプロトタイプ準拠のテキスト。select を重ねて操作を任せる。 */}
                {STATUS_FILTER_OPTIONS.find((o) => o.value === status)?.label} ▾
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value as StatusFilter)
                  }
                  aria-label="ステータスで絞り込む"
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  {STATUS_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <span className="whitespace-nowrap px-1 text-[12.5px] text-muted">
                {filtered
                  ? `${visible.length} / ${applicants.length}名`
                  : `${applicants.length}名`}
              </span>
            </div>

            <ApplicantTable
              applicants={visible}
              emptyLabel={
                filtered
                  ? "条件に一致する応募者がいません。"
                  : undefined
              }
              onOpenDetail={(applicant) =>
                setDetail({
                  applicant,
                  tab: applicant.status === "done" ? "log" : "es",
                })
              }
            />
          </div>
        </div>
      </div>

      {addOpen && (
        <AddApplicantModal
          pending={pending}
          onSubmit={handleAdd}
          onClose={() => setAddOpen(false)}
        />
      )}

      {detail && (
        <ApplicantDrawer
          applicant={detail.applicant}
          tab={detail.tab}
          onTabChange={(tab) => setDetail({ ...detail, tab })}
          onRequestDelete={() => {
            setDeleteError(null);
            setDeleteTarget(detail.applicant);
          }}
          onClose={() => setDetail(null)}
        />
      )}

      {/* ドロワー（z-50）より後に描画して手前に重ねる */}
      {deleteTarget && (
        <DeleteApplicantModal
          applicant={deleteTarget}
          pending={pending}
          error={deleteError}
          onConfirm={() => handleDelete(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
