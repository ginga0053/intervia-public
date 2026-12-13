import {
  STATUS_BADGE_CLASS,
  STATUS_LABEL,
  type ApplicantStatus,
} from "@/lib/applicants";

export function StatusBadge({ status }: { status: ApplicantStatus }) {
  return (
    <span
      className={`whitespace-nowrap rounded-pill px-[9px] py-[3px] text-[11px] font-semibold ${STATUS_BADGE_CLASS[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}
