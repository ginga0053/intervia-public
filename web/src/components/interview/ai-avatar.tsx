"use client";

import type { InterviewPhase } from "@/lib/interview";

/**
 * AI面接官のアバター。多重リングのパルス＋中心グラデ球で構成し、
 * speaking では白い縦バーがイコライザー動作、listening ではリングスピナーになる。
 * スマホ版とPC版で寸法だけが異なるため、仕様を表に切り出している。
 */
type Variant = "mobile" | "desktop";

const SPEC = {
  mobile: {
    outer: 168,
    core: 100,
    barWidth: 5,
    barGap: 4,
    barHeights: [26, 38, 20, 32],
    spinner: 26,
    spinnerBorder: 3,
    ringInsets: [0, 16],
    ringOpacity: { speaking: 0.28, listening: 0.12 },
    coreShadow: "0 10px 30px rgba(47,87,212,.4)",
  },
  desktop: {
    outer: 240,
    core: 140,
    barWidth: 7,
    barGap: 6,
    barHeights: [34, 50, 26, 42],
    spinner: 34,
    spinnerBorder: 4,
    ringInsets: [0, 24],
    ringOpacity: { speaking: 0.3, listening: 0.14 },
    coreShadow: "0 14px 44px rgba(47,87,212,.5)",
  },
} satisfies Record<Variant, unknown>;

type Props = {
  variant: Variant;
  phase: InterviewPhase;
};

export function AiAvatar({ variant, phase }: Props) {
  const spec = SPEC[variant];
  const speaking = phase === "speaking";

  return (
    <div
      className="relative grid place-items-center"
      style={{ width: spec.outer, height: spec.outer }}
    >
      {spec.ringInsets.map((inset, index) => (
        <div
          key={inset}
          className="absolute animate-pulse-ring rounded-full"
          style={{
            inset,
            backgroundImage: "var(--gradient-avatar-ring)",
            opacity: speaking
              ? spec.ringOpacity.speaking
              : spec.ringOpacity.listening,
            animationDelay: `${index * 0.3}s`,
          }}
        />
      ))}

      <div
        className="relative flex items-center justify-center rounded-full"
        style={{
          width: spec.core,
          height: spec.core,
          gap: spec.barGap,
          backgroundImage: "var(--gradient-avatar-core)",
          boxShadow: spec.coreShadow,
        }}
      >
        {speaking ? (
          spec.barHeights.map((height, index) => (
            <span
              key={index}
              className="inline-block animate-eq rounded-pill bg-white"
              style={{
                width: spec.barWidth,
                height,
                animationDelay: `${index * 0.15}s`,
              }}
            />
          ))
        ) : (
          // プロトタイプではリングが静止していたが、README が「スピナー」と
          // 記述しているため回転させている。
          <span
            className="inline-block animate-spin rounded-full"
            style={{
              width: spec.spinner,
              height: spec.spinner,
              border: `${spec.spinnerBorder}px solid rgba(255,255,255,.5)`,
              borderTopColor: "#fff",
            }}
          />
        )}
      </div>
    </div>
  );
}
