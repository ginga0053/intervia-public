-- =============================================================================
-- ES提出を1トランザクションで確定する関数
-- =============================================================================
-- ES提出は「ESの保存 + ステータス更新 + 面接トークン発行 + ESトークン無効化」の
-- 4操作が全部そろって初めて正しい状態になる。途中で失敗すると、面接URLは出たのに
-- ESトークンが生きたまま、といった半端な状態が生まれる。アプリ側で順番に叩くと
-- その隙間ができるため、DB関数にまとめて原子的に実行する。
--
-- トークンは JS 側で生成（crypto ベース）して p_iv_token に渡す。SQL 側で作らない
-- のは、既存の generateAccessToken() と生成方式をそろえるため。
-- =============================================================================

create or replace function submit_es(
  p_token    text,
  p_data     jsonb,
  p_iv_token text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_applicant uuid;
begin
  -- ESトークンを検証（存在し、まだ失効していないこと）
  select applicant_id into v_applicant
  from access_tokens
  where token = p_token and kind = 'es' and revoked_at is null;

  if v_applicant is null then
    raise exception 'ESトークンが無効か、すでに提出済みです';
  end if;

  -- ESを確定保存（下書きがあれば上書き、submitted_at を打つ）
  insert into es_responses (applicant_id, data_jsonb, submitted_at)
  values (v_applicant, p_data, now())
  on conflict (applicant_id)
  do update set data_jsonb = excluded.data_jsonb, submitted_at = now();

  -- ステータスを「ES提出済」へ
  update applicants set status = 'submitted' where id = v_applicant;

  -- 面接トークンを発行（再送などで既にあれば作らない）
  insert into access_tokens (applicant_id, kind, token)
  values (v_applicant, 'iv', p_iv_token)
  on conflict (applicant_id, kind) do nothing;

  -- ESトークンを無効化（提出後は記入し直せない）
  update access_tokens
  set used_at = now(), revoked_at = now()
  where token = p_token and kind = 'es';
end;
$$;

-- 匿名クライアントから直接呼べないようにする（RLS全拒否と方針をそろえる）。
-- 呼び出しはサーバー側の secret キー経由に限る。
revoke all on function submit_es(text, jsonb, text) from public, anon, authenticated;
