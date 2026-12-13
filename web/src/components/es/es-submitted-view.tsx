const COMPANY = "ABC株式会社";

/**
 * ES提出後の画面。提出直後にも、提出済みURLへの再訪時にも使う。
 * justSubmitted で文言だけ切り替える。
 */
export function EsSubmittedView({
  justSubmitted = false,
}: {
  justSubmitted?: boolean;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-5">
      <div className="w-[420px] max-w-full rounded-panel border border-line bg-surface px-8 py-10 text-center shadow-card">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-st-done-bg text-[22px] font-bold text-st-done">
          ✓
        </div>
        <h1 className="text-[17px] font-bold">
          {justSubmitted
            ? "エントリーシートを提出しました"
            : "提出済みのエントリーシートです"}
        </h1>
        <p className="mt-3 text-[13px] leading-[1.8] text-muted">
          {justSubmitted ? (
            <>
              ご記入ありがとうございました。
              <br />
              面接のご案内は、担当者より別途お送りします。
            </>
          ) : (
            <>
              このエントリーシートはすでに提出されており、
              <br />
              内容の変更はできません。
            </>
          )}
        </p>
        <div className="mt-7 text-[11.5px] text-faint">{COMPANY}</div>
      </div>
    </div>
  );
}
