"use client";

import { ES_SECTIONS, sectionNavLabel } from "@/lib/es-form";

type Props = {
  step: number;
  onSelect: (step: number) => void;
};

/** PC版のみ表示するセクションナビ（幅248pxの左カラム）。 */
export function SectionNav({ step, onSelect }: Props) {
  return (
    <nav className="hidden border-r border-line bg-thead px-5 py-6 lg:block">
      <div className="mb-1 text-[19px] font-bold">エントリーシート</div>
      <div className="mb-5 text-[12px] text-muted">全6セクション</div>
      <div className="flex flex-col gap-1">
        {ES_SECTIONS.map((section, index) => {
          const number = index + 1;
          const current = number === step;
          const done = number < step;

          return (
            <button
              key={section.title}
              type="button"
              onClick={() => onSelect(number)}
              className={`flex cursor-pointer items-center gap-2.5 rounded-control-lg px-[11px] py-[9px] text-left text-[12.5px] ${
                current
                  ? "bg-primary-soft font-bold text-primary"
                  : "font-medium text-body"
              }`}
            >
              <span
                className={`grid size-[22px] flex-none place-items-center rounded-full text-[11px] font-bold ${
                  current
                    ? "bg-primary text-white"
                    : done
                      ? "bg-st-done text-white"
                      : "bg-line text-faint"
                }`}
              >
                {done ? "✓" : number}
              </span>
              {sectionNavLabel(section)}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
