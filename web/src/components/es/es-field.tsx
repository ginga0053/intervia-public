"use client";

import type { EsDraft, EsField } from "@/lib/es-form";

/*
 * フィールドの寸法はスマホ版とPC版でわずかに異なる（プロトタイプ準拠）。
 *   input padding : 12px 13px → lg: 11px 13px
 *   area min-height: 92px     → lg: 88px
 *   ラベル         : 12px     → lg: 12.5px
 *   フィールド間gap : 7px      → lg: 8px
 */

const CONTROL_BORDER = "rounded-control-lg border border-field";

type Props = {
  field: EsField;
  draft: EsDraft;
  /** 必須なのに未入力のまま「次へ」を押されたフィールド。枠を赤くする。 */
  invalid?: boolean;
  onChange: (draft: EsDraft) => void;
};

export function EsFieldControl({ field, draft, invalid, onChange }: Props) {
  // input / area は枠線で示す。chips / seg は枠が選択状態を表すため、行の注記で示す。
  const border = invalid
    ? "rounded-control-lg border border-danger"
    : CONTROL_BORDER;

  switch (field.type) {
    case "input":
      return (
        <input
          id={field.id}
          value={draft.text[field.id] ?? ""}
          placeholder={field.placeholder}
          onChange={(event) =>
            onChange({
              ...draft,
              text: { ...draft.text, [field.id]: event.target.value },
            })
          }
          className={`${border} px-[13px] py-3 text-[14px] text-ink outline-none lg:py-[11px]`}
        />
      );

    case "area": {
      const value = draft.text[field.id] ?? "";
      return (
        <>
          <textarea
            id={field.id}
            value={value}
            maxLength={field.max}
            onChange={(event) =>
              onChange({
                ...draft,
                text: { ...draft.text, [field.id]: event.target.value },
              })
            }
            className={`${border} min-h-[92px] px-[13px] py-3 text-[13.5px] leading-[1.75] text-ink outline-none lg:min-h-[88px]`}
          />
          <div className="text-right text-[11px] text-fainter">
            {value.length} / {field.max}
          </div>
        </>
      );
    }

    case "chips": {
      const selected = draft.multi[field.id] ?? [];
      return (
        <div className="flex flex-wrap gap-[7px]">
          {field.options.map((option, index) => {
            const on = selected.includes(index);
            return (
              <button
                key={option}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onChange({
                    ...draft,
                    multi: {
                      ...draft.multi,
                      [field.id]: on
                        ? selected.filter((i) => i !== index)
                        : [...selected, index],
                    },
                  })
                }
                className={`cursor-pointer whitespace-nowrap rounded-pill px-[13px] py-[7px] text-[12.5px] ${
                  on
                    ? "border-[1.5px] border-primary bg-primary-soft font-semibold text-primary"
                    : "border border-field text-muted"
                }`}
              >
                {on ? `✓ ${option}` : option}
              </button>
            );
          })}
        </div>
      );
    }

    case "seg": {
      const selected = draft.choice[field.id];
      return (
        <div className="flex gap-2">
          {field.options.map((option, index) => {
            const on = selected === index;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onChange({
                    ...draft,
                    choice: { ...draft.choice, [field.id]: index },
                  })
                }
                className={`flex-1 cursor-pointer whitespace-nowrap rounded-control-lg p-2.5 text-center text-[13px] ${
                  on
                    ? "border-[1.5px] border-primary bg-primary-soft font-bold text-primary"
                    : "border border-field text-muted"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      );
    }
  }
}

/** ラベル + コントロール。area / chips はPCレイアウトで全幅を占める。 */
export function EsFieldRow({ field, draft, invalid, onChange }: Props) {
  const fullWidth = field.type === "area" || field.type === "chips";

  return (
    <div
      id={`es-field-${field.id}`}
      className={`flex flex-col gap-[7px] lg:gap-2 ${
        fullWidth ? "lg:col-span-2" : ""
      }`}
    >
      <label
        htmlFor={field.id}
        className="text-[12px] font-semibold leading-[1.5] text-body lg:text-[12.5px]"
      >
        {field.label} {field.required && <span className="text-danger">*</span>}
      </label>
      <EsFieldControl
        field={field}
        draft={draft}
        invalid={invalid}
        onChange={onChange}
      />
      {invalid && (
        <div className="text-[11.5px] text-danger">この項目は必須です。</div>
      )}
    </div>
  );
}
