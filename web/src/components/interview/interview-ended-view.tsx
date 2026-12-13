const COMPANY = "ABC株式会社";

/**
 * 面接終了後の画面。終了直後にも、終了済みURLへの再訪時にも使う。
 */
export function InterviewEndedView() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-shell px-5">
      <div className="w-[420px] max-w-full rounded-panel border border-line bg-surface px-8 py-10 text-center shadow-card">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-st-done-bg text-[22px] font-bold text-st-done">
          ✓
        </div>
        <h1 className="text-[17px] font-bold">面接は終了しました</h1>
        <p className="mt-3 text-[13px] leading-[1.8] text-muted">
          ご協力いただきありがとうございました。
          <br />
          選考結果は、担当者より別途ご連絡します。
        </p>
        <div className="mt-7 text-[11.5px] text-faint">{COMPANY}</div>
      </div>
    </div>
  );
}
