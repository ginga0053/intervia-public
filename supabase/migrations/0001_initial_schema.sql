-- =============================================================================
-- Intervia / AI面接官  初期スキーマ
-- =============================================================================
-- 適用方法: Supabase ダッシュボード → SQL Editor に貼り付けて実行する。
--
-- アクセス方針:
--   全テーブルで RLS を有効化し、ポリシーは一切作らない（＝既定で全拒否）。
--   ブラウザの publishable キーからは何も読めない。応募者側・管理側を問わず、
--   データアクセスは必ずサーバー（Route Handler）が secret キーで行い、その手前で
--   トークン検証・認可を済ませる。RLS ポリシーの記述ミスが即情報漏えいに
--   つながる構成を避けるための選択。
-- =============================================================================


-- --- 列挙型 -------------------------------------------------------------------
-- 再実行できるよう、既にある場合は握りつぶす。

do $$ begin
  create type applicant_status as enum ('unsubmitted', 'submitted', 'scheduled', 'done');
exception when duplicate_object then null; end $$;

do $$ begin
  -- 'es' = ES記入用URL, 'iv' = 面接用URL
  create type access_token_kind as enum ('es', 'iv');
exception when duplicate_object then null; end $$;

do $$ begin
  create type interview_session_status as enum ('created', 'in_progress', 'completed', 'aborted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type transcript_role as enum ('assistant', 'applicant');
exception when duplicate_object then null; end $$;


-- --- companies ---------------------------------------------------------------
-- MVPは1社のみだが、将来の複数社対応に備えて他テーブルから参照させておく。

create table if not exists companies (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  created_at  timestamptz not null default now()
);


-- --- interview_templates -----------------------------------------------------
-- MVPは1テンプレのみ。questions_json は文字列の配列を想定。

create table if not exists interview_templates (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references companies (id) on delete cascade,
  name            text not null,
  questions_json  jsonb not null default '[]'::jsonb,
  created_at      timestamptz not null default now()
);

create index if not exists interview_templates_company_id_idx
  on interview_templates (company_id);


-- --- applicants --------------------------------------------------------------

create table if not exists applicants (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references companies (id) on delete cascade,
  full_name     text not null,
  gender        text,
  birth_date    date,
  scheduled_at  timestamptz,
  status        applicant_status not null default 'unsubmitted',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists applicants_company_id_idx on applicants (company_id);
create index if not exists applicants_scheduled_at_idx on applicants (scheduled_at);


-- --- access_tokens -----------------------------------------------------------
-- 推測不能なランダムトークン（URL-safe 128bit以上）を保持する。
--
-- トークンは平文で保存する。管理画面が発行済みURLをいつでも表示・コピーできる
-- 必要があるため、パスワードのようなハッシュ保存にはできない。代わりに RLS 全拒否 +
-- サーバー経由アクセスで保護する。DBダンプが漏れた場合はトークンも漏れる点は
-- 承知しておくこと。
--
-- 無効化の考え方:
--   used_at    … 使用済み（ES提出 / 面接完了）
--   revoked_at … 明示的な失効
--   expires_at … MVPでは常に null（有効期限なし）。将来の拡張余地として列だけ持つ。

create table if not exists access_tokens (
  id            uuid primary key default gen_random_uuid(),
  applicant_id  uuid not null references applicants (id) on delete cascade,
  kind          access_token_kind not null,
  token         text not null,
  expires_at    timestamptz,
  used_at       timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now()
);

-- トークンはURLの一意な鍵。衝突と重複発行を型レベルで防ぐ。
create unique index if not exists access_tokens_token_key on access_tokens (token);

-- 応募者ごとに kind は1つずつ（ES用1本・面接用1本）。
create unique index if not exists access_tokens_applicant_kind_key
  on access_tokens (applicant_id, kind);


-- --- es_responses ------------------------------------------------------------
-- 正規化されたESデータ。submitted_at が null の間は下書き。
-- 応募者ごとに1行。

create table if not exists es_responses (
  id            uuid primary key default gen_random_uuid(),
  applicant_id  uuid not null references applicants (id) on delete cascade,
  data_jsonb    jsonb not null default '{}'::jsonb,
  submitted_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create unique index if not exists es_responses_applicant_id_key
  on es_responses (applicant_id);


-- --- interview_sessions ------------------------------------------------------
-- 面接開始時に es_responses を Markdown 化して es_markdown_snapshot に固定保存する。
-- 以降ESが編集されても面接コンテキストは変わらない。
-- status により transcript の完全性（正常終了したか）を判定できる。

create table if not exists interview_sessions (
  id                    uuid primary key default gen_random_uuid(),
  applicant_id          uuid not null references applicants (id) on delete cascade,
  template_id           uuid references interview_templates (id) on delete set null,
  es_markdown_snapshot  text,
  status                interview_session_status not null default 'created',
  started_at            timestamptz,
  ended_at              timestamptz,
  created_at            timestamptz not null default now()
);

create index if not exists interview_sessions_applicant_id_idx
  on interview_sessions (applicant_id);


-- --- interview_transcripts ---------------------------------------------------
-- 発話ログ。MVPは音声録音なしだが、transcript は最初から時系列で永続化する
-- （管理画面の発話ログはこのテーブルを seq 順に読むだけ）。
--
-- append-only: 監査性のため編集・削除を許さない。RLS は secret キーには効かない
-- ため、トリガーで DB 側から禁止する。
--
-- started_at_ms はセッション開始からの相対ミリ秒。管理画面の mm:ss 表示に使う。

create table if not exists interview_transcripts (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references interview_sessions (id) on delete cascade,
  seq            integer not null,
  role           transcript_role not null,
  text           text not null,
  started_at_ms  integer,
  ended_at_ms    integer,
  created_at     timestamptz not null default now()
);

create unique index if not exists interview_transcripts_session_seq_key
  on interview_transcripts (session_id, seq);

create or replace function forbid_transcript_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'interview_transcripts is append-only (% is not allowed)', tg_op;
end;
$$;

drop trigger if exists interview_transcripts_no_update on interview_transcripts;
create trigger interview_transcripts_no_update
  before update on interview_transcripts
  for each row execute function forbid_transcript_mutation();

drop trigger if exists interview_transcripts_no_delete on interview_transcripts;
create trigger interview_transcripts_no_delete
  before delete on interview_transcripts
  for each row execute function forbid_transcript_mutation();


-- --- updated_at の自動更新 -----------------------------------------------------

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists applicants_set_updated_at on applicants;
create trigger applicants_set_updated_at
  before update on applicants
  for each row execute function set_updated_at();

drop trigger if exists es_responses_set_updated_at on es_responses;
create trigger es_responses_set_updated_at
  before update on es_responses
  for each row execute function set_updated_at();


-- --- RLS ---------------------------------------------------------------------
-- 全テーブルで有効化し、ポリシーは作らない = anon / publishable キーからは全拒否。
-- secret キー（service_role）は RLS を迂回するので、サーバー側からは通常どおり
-- 読み書きできる。

alter table companies             enable row level security;
alter table interview_templates   enable row level security;
alter table applicants            enable row level security;
alter table access_tokens         enable row level security;
alter table es_responses          enable row level security;
alter table interview_sessions    enable row level security;
alter table interview_transcripts enable row level security;
