-- =============================================================================
-- 面接終了を1トランザクションで確定する関数
-- =============================================================================
-- 面接の「終了」は、セッションの完了・応募者ステータスの更新・面接トークンの
-- 無効化の3操作がそろって初めて正しい状態になる。submit_es と同じく、途中で
-- 失敗した半端な状態を避けるためDB関数にまとめる。
--
-- 冪等：既に無効化済みのトークンで呼ばれても何もしない（二重終了で壊れない）。
-- =============================================================================

create or replace function complete_interview(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_applicant uuid;
begin
  select applicant_id into v_applicant
  from access_tokens
  where token = p_token and kind = 'iv' and revoked_at is null;

  -- 無効なトークン、または既に終了済みなら何もしない
  if v_applicant is null then
    return;
  end if;

  -- 進行中のセッションを完了扱いにする
  update interview_sessions
  set status = 'completed', ended_at = now()
  where applicant_id = v_applicant and status in ('created', 'in_progress');

  -- 応募者を「面接完了」へ
  update applicants set status = 'done' where id = v_applicant;

  -- 面接トークンを無効化（面接後は再入室できない）
  update access_tokens
  set used_at = now(), revoked_at = now()
  where token = p_token and kind = 'iv';
end;
$$;

revoke all on function complete_interview(text) from public, anon, authenticated;
