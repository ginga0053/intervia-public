-- =============================================================================
-- companies を廃止する
-- =============================================================================
-- 自社でしか使わないため、companies は applicants と interview_templates に
-- 同じIDを配る以外の仕事をしていなかった。name を読むコードは1箇所も無く、
-- 画面に出る社名はコード側のハードコード。
--
-- 社名がDBとコードの2箇所にある状態は実害も出していて、seed.sql の社名を
-- 変えたとき、重複防止の `where not exists (... where name = ...)` が古い行を
-- 見落として2社目を挿入する状態になっていた。応募者がどちらの社に紐づくかは
-- `limit(1)` 任せで、面接テンプレートの引き当ても道連れになる。
--
-- 複数社対応が必要になったら、その時点で改めて設計する。
-- =============================================================================

-- 列を落とすと、FK制約と company_id のインデックスも一緒に落ちる。
alter table applicants          drop column if exists company_id;
alter table interview_templates drop column if exists company_id;

drop table if exists companies;
