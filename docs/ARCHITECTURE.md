# アーキテクチャと設計判断

このドキュメントは「なぜこう作ったか」を残すもの。コードを読むだけでは分からない
意図・制約・落とし穴を、別PC/別の人が壊さずに引き継げるようまとめる。
「何が終わっていて次に何をするか」は [STATUS.md](./STATUS.md) を参照。

---

## 全体像

新卒採用向けの「AI面接官」Webアプリ。3つの画面がある。

| 画面 | ルート | 対象 | 認可 |
|---|---|---|---|
| A 応募者管理 | `/admin` | 採用担当者 | Supabase Auth（メール+パスワード） |
| B ES記入 | `/es/{token}` | 応募者 | トークンURLのみ（ログイン無し） |
| C AI面接 | `/iv/{token}` | 応募者 | トークンURLのみ（ログイン無し） |

MVPスコープ：単一企業・単一面接テンプレート・日本語・音声録音なし。

技術構成：Next.js 16（App Router）+ React 19 + Tailwind CSS v4 / Supabase（Postgres + RLS）
/ OpenAI Realtime API（WebRTC接続・文字起こし保存）。

---

## 環境の前提（重要）

- **Node.js 22以上が必須。** Node 20 では `@supabase/supabase-js` が
  native WebSocket 不足で起動時に例外を投げる。開発機では nvm-windows で 24.18.0 を使用。
- **Supabaseキーは新形式**（`sb_publishable_…` / `sb_secret_…`）。`@supabase/supabase-js`
  は 2.109 以降で対応。
- **秘密情報は `web/.env.local` に置き、gitに入れない。** 雛形は
  [web/.env.local.example](../web/.env.local.example)。`NEXT_PUBLIC_` が付く変数だけが
  ブラウザに露出する。service / OpenAI キーには絶対に付けない。

---

## セキュリティモデル

### 1. RLS は「全拒否」

全テーブルで Row Level Security を有効化し、**ポリシーを一切作らない**。つまり
匿名（publishable キー）からは1行も読めない。データアクセスはすべてサーバー側が
secret キー（`getServiceClient()`）で行い、その手前でトークン検証・認可を済ませる。

- **なぜ：** ポリシーを書くと、その記述ミスが即・全応募者の個人情報漏えいに直結する。
  「そもそもブラウザから触れない」構成にして、認可判断をアプリの1か所に集約する方が安全。
- **代償：** RLS に守りを頼れないぶん、サーバーコードのトークン検証が唯一の砦。
  `src/server/*.ts` の各関数は、データを触る前に必ずトークン/セッションを検証している。

### 2. 応募者側はトークンURL方式

応募者はアカウントを持たない。ES記入用・面接用に、推測不能なランダムトークン
（`crypto.randomBytes(32)` = 256bit を base64url、`src/lib/tokens.ts`）を発行し、URLに埋める。
URLを知る人だけがアクセスできる。

- ESトークンは応募者の**追加時**に発行。面接トークンは**ES提出時**に発行。
- 使い終わったら無効化する：ES提出でESトークンを、面接完了で面接トークンを
  `revoked_at` で失効させる。失効済みトークンで開くと「提出済み」「終了しました」画面になる。
- **トークンは平文保存。** 管理画面が発行済みURLをいつでも表示・コピーする必要があるため、
  ハッシュ保存にはできない。DBダンプが漏れればトークンも漏れる点は許容している
  （RLS全拒否＋サーバー経由アクセスで補う）。

### 3. 管理画面の認可は2層（多層防御）

- `src/proxy.ts`（Next.js 16 では `middleware` は `proxy` に改称）が、未ログインの
  `/admin` アクセスを `/login` にリダイレクトする。matcher は `/admin/:path*` と `/login` のみ。
- **それだけに頼らない。** Server Action と Server Component 側でも
  `requireRecruiter()` / `getRecruiter()`（`src/server/auth.ts`）で必ず検証する。
  Server Action は UI を経由せず直接 POST でも呼べるため、proxy のリダイレクトでは守れない。
- セッション判定は `getSession()` ではなく **`getUser()`** を使う。前者は Cookie を
  検証せずそのまま信じるため、サーバー側の認可には使えない。
- Supabase ダッシュボードで **新規登録をオフ**にし、担当者アカウントは手動作成する
  （詳細は [STATUS.md](./STATUS.md) のセットアップ項）。

---

## データモデル

`supabase/migrations/` に全SQLがある。新しいSupabaseプロジェクトでも、番号順に
SQL Editor で流せば再現できる。

| テーブル | 役割 |
|---|---|
| `interview_templates` | 面接テンプレート（`questions_json`）。MVPは1つ |
| `applicants` | 応募者。`status`: unsubmitted / submitted / scheduled / done |
| `access_tokens` | ES/面接トークン。`kind`: es / iv、`revoked_at` で無効化 |
| `es_responses` | ES回答。`data_jsonb` に全項目、`submitted_at` で提出確定 |
| `interview_sessions` | 面接セッション。`es_markdown_snapshot`、`status` |
| `interview_transcripts` | 発話ログ。**追記専用** |

### 設計上の判断

- **ESは正規化せず `data_jsonb` に全項目を1本で持つ。** 実際のESは項目が多く増減もするため、
  カラムを切るとマイグレーションが頻発する。検索・集計が必要になったら、その項目だけ
  カラムに切り出す方針。`data_jsonb` の中身は UI の `EsDraft` 形（`{text, choice, multi}`）
  をそのまま入れている（`src/lib/es-form.ts`）。
- **`interview_transcripts` は追記専用**（監査性）。UPDATE / DELETE を DBトリガーで拒否する
  （0001）。個人情報の削除要求には `purge_applicant()`（0002）経由でのみ対応する
  ＝トリガーを設定フラグで一時的に通す。素の DELETE は常に弾かれる。
- **複数テーブルにまたがる操作は DB関数で原子的に行う。** アプリから個別に叩くと途中失敗で
  半端な状態（面接URLは出たのにESトークンが生きている等）が生じるため。
  - `submit_es()`（0003）：ES確定保存 + status=submitted + 面接トークン発行 + ESトークン無効化
  - `complete_interview()`（0004）：セッション完了 + 応募者done + 面接トークン無効化（冪等）
  - いずれも `security definer` かつ匿名からの実行を `revoke`。secret キーからのみ呼べる。
- **企業テーブルは持たない**（0005で廃止）。自社でしか使わないため、`companies` は他テーブルに
  IDを配るだけで、`name` を読むコードが1箇所も無かった。画面に出る社名はコード側の定数。
  DBとコードの両方に社名がある状態が seed の重複挿入を招いたため、テーブルごと落とした。
  複数社対応が必要になったら、その時点で改めて設計する。
- **ES → Markdown スナップショットは面接開始時に固定**する（`interview_sessions` 作成時、
  `src/server/interview.ts`）。以降ESが編集されても面接コンテキストは変わらない。
  この Markdown を Realtime API のシステムプロンプト（面接官へのコンテキスト）
  に渡す。変換は `esToMarkdown()`（`src/lib/applicant-detail.ts`）。

### 将来拡張の余地（未実装）

- 音声録音：`interview_recordings` を session の子テーブルとして後付けできるよう、
  session 中心に子テーブルがぶら下がる構成にしてある。transcript と録音は分離する。
- トークンの有効期限は発行から30日。より短い期限やPINは運用要件に応じて追加できる。

---

## コード構成

```
web/src/
├── app/
│   ├── admin/       画面A（page=一覧, actions=追加/詳細取得）
│   ├── es/[token]/  画面B（page, actions=保存/提出）
│   ├── iv/[token]/  画面C（page, actions=開始/終了）
│   ├── login/       ログイン（page, form, actions）
│   ├── layout.tsx   Noto Sans JP、ja
│   └── globals.css  デザイントークン（@theme）+ keyframes
├── components/      画面ごとのUI（admin / es / interview）
├── lib/             クライアント安全な共有物
│   ├── supabase/    types(手書き), server(secretキー), auth-server(Cookieセッション)
│   ├── tokens.ts    トークン発行・URL組み立て
│   ├── es-form.ts   ES全6セクションの定義
│   ├── applicants.ts / applicant-detail.ts / interview.ts  型と純粋関数
├── server/          server-only。DBアクセスと認可（applicants/es/interview/auth/applicant-detail）
└── proxy.ts         管理画面の認可リダイレクト
```

### 守るべき約束

- **`import "server-only"`** は消さない。`src/lib/supabase/server.ts` や `src/server/*.ts`
  の先頭にあり、secret キーを使うコードがクライアントバンドルに混入したらビルドを失敗させる。
- **DBアクセスと表示変換を分離する。** 純粋変換（`buildEsSections` / `esToMarkdown` /
  `buildLogView` など）は `src/lib/` に置き、単体で検証できるようにしている。DBクエリは
  `src/server/` 側。
- **デザイントークンは `globals.css` の `@theme` に集約。** 色・角丸・影・アニメーションは
  ハンドオフの `design_handoff_ai_interviewer/` を出典に定義済み。個別コンポーネントで
  生の色を書かず、トークン経由で参照する。
- **スキーマを変えたら `src/lib/supabase/types.ts` も手で合わせる。** 型は自動生成していない。
  特に Insert 型は、NULL可/デフォルトありの列を Partial にしておくこと（さもないと
  upsert/insert で「列が足りない」型エラーになる）。

### UIの忠実度メモ

- 画面C はスマホ（ライト）とPC（ダーク `#0f1524`）で配色が反転するため、レスポンシブ
  修飾子ではなく2コンポーネント（`interview-mobile` / `interview-desktop`）に分け、
  セッション状態だけ共有している。それ以外の画面は `lg:` 修飾子で1セットに統合。
- 面接の音声対話は `useRealtimeInterviewSession` がOpenAI Realtime APIへWebRTC接続する。
  `useMockInterviewSession` はUI単体確認用に残しているが、本番画面からは使用しない。
- セッション発行は `issue_realtime_session()` で面接トークンごとに最大5回・10秒間隔へ制限する。
  transcriptは `append_interview_transcript()` で入力上限と500件上限を検証し、同時追記を直列化する。
- 面接開始前に外部送信への同意画面を表示する。音声・氏名・ESはOpenAIへ送信し、
  transcriptをDBへ保存するが、音声ファイルは保存しない。

---

## 検証のやり方（この環境の癖）

- ブラウザのスクリーンショット取得が不安定なため、**算出スタイル（computed style）と
  プログラム操作**で検証してきた。見た目の最終確認はユーザーの目視に委ねている。
- 管理画面の検証はログインが要る（パスワード入力はアシスタント側では不可）。応募者側
  （画面B/C）はトークンURLで検証できる。
- サーバーロジックの検証には、REST API直叩き or `node --env-file=.env.local --import tsx`
  でスクリプトを回している（`tsx` は devDependency）。
