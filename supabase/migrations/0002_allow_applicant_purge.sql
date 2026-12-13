-- =============================================================================
-- 応募者の削除経路を用意する
-- =============================================================================
-- 0001 で interview_transcripts に append-only トリガーを置いた結果、
-- applicants の削除が cascade の途中で必ず失敗するようになっていた。
-- 発話ログが1件でもある応募者は、二度と削除できない状態だった。
--
-- 個人情報の削除要求に応じられないのは不可なので、
--   - 通常の UPDATE / DELETE は引き続き全面禁止
--   - purge_applicant() を通した削除だけを例外的に許可
-- という形に変える。トランザクションローカルな設定フラグで判定するため、
-- アプリから素の DELETE を投げても従来どおり弾かれる。
-- =============================================================================

create or replace function forbid_transcript_mutation()
returns trigger
language plpgsql
as $$
begin
  -- purge_applicant() 経由の削除のみ通す
  if tg_op = 'DELETE'
     and coalesce(current_setting('app.allow_transcript_purge', true), 'off') = 'on'
  then
    return old;
  end if;

  raise exception 'interview_transcripts is append-only (% is not allowed)', tg_op;
end;
$$;


-- 応募者と、その配下（トークン・ES・セッション・発話ログ）を完全に削除する。
-- 個人情報の削除要求への対応専用。通常の運用フローからは呼ばないこと。
create or replace function purge_applicant(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 第3引数 true でトランザクションローカル。呼び出し終了時に自動で戻る。
  perform set_config('app.allow_transcript_purge', 'on', true);
  delete from applicants where id = target;
  perform set_config('app.allow_transcript_purge', 'off', true);
end;
$$;

-- 匿名クライアントから呼べないようにする（RLS 全拒否と方針を揃える）。
revoke all on function purge_applicant(uuid) from public, anon, authenticated;
