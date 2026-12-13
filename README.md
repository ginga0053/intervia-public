# Intervia — AI面接官

新卒採用向けの「AI面接官」Webアプリ。応募者がエントリーシート（ES）を登録し、AI面接官と日本語の音声面接を行う。採用担当者は管理画面で応募者・ES・発話ログを確認する。

MVPスコープ：**単一企業・単一面接テンプレート・日本語・音声録音なし**。

## ドキュメント

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — 設計判断・データモデル・セキュリティモデル（なぜこう作ったか）
- [docs/STATUS.md](docs/STATUS.md) — 進捗・次にやること・別PCへの引き継ぎ手順

## 構成

```
design_handoff_ai_interviewer/  デザインハンドオフ（実装の参照元。.dc.html はブラウザで直接開ける）
docs/                           設計判断（ARCHITECTURE）と進捗（STATUS）
supabase/migrations/            スキーマとRLSのSQL
supabase/seed.sql               初期データ（面接テンプレート1件）
web/                            Next.js アプリ
```

## 技術構成

| 領域 | 採用技術 |
|---|---|
| フロント | Next.js 16（App Router）+ React 19 + Tailwind CSS v4 |
| バックエンド / DB | Supabase（Postgres + RLS） |
| 音声AI | OpenAI Realtime API（WebRTC・文字起こし保存） |

**Node.js 22 以上が必要です。** Node 20 では `@supabase/supabase-js` が native WebSocket 不足で起動しません。

## 画面

| 画面 | ルート | 対象 | 認可 |
|---|---|---|---|
| A 応募者管理 | `/admin` | 採用担当者 | Supabase Auth（メール+パスワード） |
| B ES記入 | `/es/{token}` | 応募者 | トークンURLのみ |
| C AI面接 | `/iv/{token}` | 応募者 | トークンURLのみ |

## セットアップ

### 1. 依存関係

```bash
cd web
npm install
```

### 2. Supabase

Supabase でプロジェクトを作成し、SQL Editor で以下をこの順に実行する。

`supabase/migrations/` の `0001`〜`0006` を番号順に実行し、最後に
`supabase/seed.sql` を実行する。

続いて `Authentication` の設定を行う。

- `Sign In / Providers → Email` の **"Allow new users to sign up" をオフ**にする。
  有効のままだと誰でもアカウントを作成して `/admin` に入れてしまう。
- `Users → Add user` で採用担当者のアカウントを作成する。
  **"Auto Confirm User" を有効**にすること（SMTP未設定だと確認メールが届かない）。

### 3. 環境変数

```bash
cp .env.local.example .env.local
```

`.env.local` に値を記入する。必要なキーと取得先はファイル内のコメントを参照。
`SUPABASE_SERVICE_ROLE_KEY` と `OPENAI_API_KEY` はサーバー専用で、`NEXT_PUBLIC_` を付けてはならない。

### 4. 起動

```bash
npm run dev
```

## セキュリティ方針

- **RLS は全テーブルで有効化し、ポリシーは作らない**（＝既定で全拒否）。ブラウザの publishable キーからは1行も読めない。データアクセスは必ずサーバー側が secret キーで行い、その手前でトークン検証・認可を済ませる。ポリシーの記述ミスが即漏えいにつながる構成を避けるための選択。
- **管理画面の認可は2層**。`src/proxy.ts` のリダイレクトに加え、Server Action と Server Component でも `requireRecruiter()` / `getRecruiter()` で検証する。Server Action は UI を経由せず直接 POST でも呼べるため、proxy だけでは守れない。
- **`interview_transcripts` は追記専用**。UPDATE / DELETE を DB トリガーで拒否する。個人情報の削除要求には `purge_applicant()` 経由でのみ対応する。
- **アクセストークンは平文保存**。管理画面が発行済みURLをいつでも表示・コピーする必要があるため。DBダンプが漏れればトークンも漏れる点は許容している。
- **アクセストークンは30日で失効**。期限切れ・使用済み・明示失効済みのURLはサーバーとDB関数の両方で拒否する。
- **Realtime APIのコスト悪用をDBで制限**。面接トークンごとにセッション発行は最大5回・10秒間隔。発話ログもサイズ・件数を制限し、採番をDBロックで直列化する。
- **外部送信への同意**。面接開始前に、音声・氏名・ESをOpenAIへ送信し、文字起こしを保存することを明示する。音声ファイル自体は保存しない。
- **入力はサーバー側でも検証**。ES、アクセストークン、発話ログは型・文字数・件数を信頼境界で検証する。

## 現在の実装状況

- [x] 画面A / B / C のUI（デザインハンドオフに準拠）
- [x] Supabase スキーマ・RLS・トリガー
- [x] 管理画面の認証（Supabase Auth）
- [x] 応募者の追加とESトークン発行
- [x] 画面B のトークン検証とES保存
- [x] 画面C のトークン検証と面接セッション
- [x] OpenAI Realtime API 接続
- [x] ES → Markdown スナップショット生成
- [x] 発話ログの永続化
- [x] CSV、検索・フィルタ、必須入力チェック
- [x] 入力・発行回数制限、自動テスト、CI
- [ ] エラー・ローディングUIの最終調整
