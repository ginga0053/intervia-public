# デプロイ手順（Vercel）

GitHub `ginga0053/intervia`（Private）を Vercel に連携し、`main` への push で
自動デプロイする構成。設計の背景は [ARCHITECTURE.md](./ARCHITECTURE.md)、
進捗は [STATUS.md](./STATUS.md) を参照。

---

## 前提

- リポジトリはモノレポ構成で、Next.js アプリは **`web/`** にある。
  リポジトリ直下には `package.json` が無いので、**Root Directory の指定が必須**。
- Supabase / OpenAI は開発と同じクラウドプロジェクト・同じキーを使う
  （DBと認証ユーザーはクラウド側にあるため、そのまま引き継がれる）。
- Node.js 22以上が必須（20では `@supabase/supabase-js` が起動時に落ちる）。

---

## 1. Vercel にプロジェクトを作る

1. https://vercel.com にログイン（GitHub アカウントで可）
2. **Add New → Project → Import Git Repository** で `ginga0053/intervia` を選ぶ
   - Private リポジトリが出てこない場合は、Vercel の GitHub App に
     このリポジトリへのアクセスを許可する（*Adjust GitHub App Permissions*）
3. 設定を以下にする。

| 項目 | 値 |
|---|---|
| Framework Preset | Next.js（自動検出） |
| **Root Directory** | **`web`** ← 必ず変更する |
| Build Command | 既定（`next build`） |
| Install Command | 既定（`npm install`） |
| Node.js Version | **22.x 以上** |

4. 環境変数（次項）を入れてから **Deploy**。

---

## 2. 環境変数

Project Settings → Environment Variables に、**`web/.env.local` と同じ6つ**を
入れる。値はローカルの `.env.local` からコピーする（このファイルには書かない）。

| 変数 | 環境 | 備考 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Production / Preview | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production / Preview | 公開前提のキー |
| `SUPABASE_SERVICE_ROLE_KEY` | Production / Preview | サーバー専用 |
| `OPENAI_API_KEY` | Production / Preview | サーバー専用 |
| `OPENAI_REALTIME_MODEL` | Production / Preview | |
| `NEXT_PUBLIC_APP_URL` | Production | **本番オリジン**（下記） |

「サーバー専用」を守っているのは**変数名に `NEXT_PUBLIC_` が付いていないこと**だけ。
Next.js は `NEXT_PUBLIC_` 付きの変数だけをクライアントバンドルへ埋め込むので、
名前さえ間違えなければ secret キーはサーバーに留まる。Vercel 側で特別な設定
（可視性の切り替え等）は要らない。**うっかり `NEXT_PUBLIC_` を付けると、その時点で
全応募者データを読み書きできるキーがブラウザに配られる。**

### 本番オリジン

Vercel が払い出したドメインは **`https://intervia-bay.vercel.app`**
（`intervia` は既に他で使われていたため `-bay` が付いた）。
`NEXT_PUBLIC_APP_URL` にはこの値を入れる。

### `NEXT_PUBLIC_APP_URL` の順番に注意

この値は応募者に渡す ES記入URL / 面接URL の組み立てに使う
（`src/lib/tokens.ts`）。デプロイ先のURLは作ってみるまで確定しないので、

1. 初回はひとまず `https://intervia.vercel.app` など想定値を入れてデプロイ
2. 実際に払い出されたドメイン（またはカスタムドメイン）を確認
3. 値を正しいオリジンに直し、**Redeploy する**

`NEXT_PUBLIC_` 付きの変数は**ビルド時にバンドルへ埋め込まれる**ため、値を変えても
再デプロイしないと反映されない。ここを忘れると、管理画面が
`http://localhost:3000/es/...` というURLを応募者向けに表示し続ける。

末尾スラッシュは付けても付けなくてもよい（`tokenUrl()` が落とす）。

---

## 3. デプロイ後の確認

1. **`/admin` を未ログインで開く** → `/login` にリダイレクトされる
2. **ログインできる**（担当者アカウントは Supabase 側にあるので、開発時と同じ）
3. **応募者を1件追加** → 発行された ES記入URL が **本番オリジン**になっている
   （`localhost` のままなら `NEXT_PUBLIC_APP_URL` の再デプロイ漏れ）
4. **そのURLをシークレットウィンドウで開く** → ES記入画面が出る（ログイン不要）
5. **ESを提出** → 面接URLが発行される
6. **面接URLを開き、マイクを許可して開始** → AI面接官の音声が返る
   （HTTPS でないとマイクが使えない。Vercel は自動でHTTPS）
7. 終了後、管理画面のドロワーで**発話ログが保存されている**ことを確認
8. `npm audit --audit-level=high` とGitHub ActionsのCIが成功していることを確認

---

## 4. 公開時の注意

- 本番URLはインターネットから誰でも到達できる。**Supabase の新規登録がオフ**か
  必ず確認する（`Authentication → Sign In / Providers → Email` の Enable Sign Ups）。
  オンのままだと、`/login` 経由で第三者が管理者アカウントを作れる余地が残る。
- 応募者向けの `/es/{token}` `/iv/{token}` は**認証なしで到達できる必要がある**ため、
  Vercel の Deployment Protection を Production に掛けてはいけない
  （Preview だけ保護するのが既定。そのままでよい）。
- OpenAI の音声往復はブラウザと OpenAI の WebRTC 直結で、Vercel の関数は
  エフェメラルトークンの発行（`/api/realtime/session`）しか担わない。
  関数の実行時間制限は面接の長さに影響しない。
- OpenAI 側に**使用量の上限**を設定しておく（面接1回あたり数分の音声が課金対象）。
- アプリ側でも面接トークン1本につきセッション発行最大5回・10秒間隔に制限している。
  回数を戻す必要がある場合は、本人確認後に `access_tokens.realtime_issued_count` を管理者が更新する。
- 応募者へ、音声・氏名・ESをOpenAIへ送ること、transcriptを保存することを事前に説明する。

---

## 5. 2回目以降

`main` に push すれば自動でビルド・デプロイされる。DBスキーマを変えたときは、
**Supabase の SQL Editor で該当マイグレーションを流すのを忘れない**
（`supabase/migrations/` はアプリからは自動適用されない）。
現在必要な最新マイグレーションは `0006_realtime_guards.sql`。未適用のままデプロイすると
Realtimeセッション発行とtranscript保存は失敗する。
