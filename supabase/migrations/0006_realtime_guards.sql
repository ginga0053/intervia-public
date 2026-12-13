-- Realtime API のコスト悪用と発話ログの競合・肥大化をDB側で防ぐ。

alter table access_tokens
  add column if not exists realtime_issued_count integer not null default 0,
  add column if not exists realtime_last_issued_at timestamptz;

-- URLが漏れた場合の影響を限定する。既存の有効トークンにも移行日から30日の期限を付ける。
alter table access_tokens
  alter column expires_at set default (now() + interval '30 days');

update access_tokens
set expires_at = now() + interval '30 days'
where expires_at is null and revoked_at is null;

create or replace function issue_realtime_session(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_applicant uuid;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'invalid interview token' using errcode = '22023';
  end if;

  update access_tokens
  set realtime_issued_count = realtime_issued_count + 1,
      realtime_last_issued_at = now()
  where token = p_token
    and kind = 'iv'
    and revoked_at is null
    and (expires_at is null or expires_at > now())
    and realtime_issued_count < 5
    and (realtime_last_issued_at is null or realtime_last_issued_at <= now() - interval '10 seconds')
  returning applicant_id into v_applicant;

  if v_applicant is null then
    raise exception 'interview token unavailable or rate limited' using errcode = 'P0001';
  end if;

  return v_applicant;
end;
$$;

revoke all on function issue_realtime_session(text) from public, anon, authenticated;

create or replace function append_interview_transcript(
  p_token text,
  p_role transcript_role,
  p_text text,
  p_started_at_ms integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_applicant uuid;
  v_session uuid;
  v_seq integer;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$'
     or p_text is null or length(btrim(p_text)) = 0 or length(p_text) > 10000
     or p_started_at_ms is null or p_started_at_ms < 0 or p_started_at_ms > 14400000
  then
    raise exception 'invalid transcript input' using errcode = '22023';
  end if;

  select applicant_id into v_applicant
  from access_tokens
  where token = p_token
    and kind = 'iv'
    and revoked_at is null
    and (expires_at is null or expires_at > now());

  if v_applicant is null then
    return;
  end if;

  select id into v_session
  from interview_sessions
  where applicant_id = v_applicant and status in ('created', 'in_progress')
  order by created_at desc
  limit 1;

  if v_session is null then
    return;
  end if;

  -- 同一セッションの採番を直列化する。複数のServer Actionが同時に届いても欠落させない。
  perform pg_advisory_xact_lock(hashtextextended(v_session::text, 0));

  if (select count(*) from interview_transcripts where session_id = v_session) >= 500 then
    raise exception 'transcript limit exceeded' using errcode = '54000';
  end if;

  select coalesce(max(seq), 0) + 1 into v_seq
  from interview_transcripts
  where session_id = v_session;

  insert into interview_transcripts (session_id, seq, role, text, started_at_ms)
  values (v_session, v_seq, p_role, p_text, p_started_at_ms);
end;
$$;

revoke all on function append_interview_transcript(text, transcript_role, text, integer)
  from public, anon, authenticated;
