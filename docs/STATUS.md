# 開発ステータスと引き継ぎ

最終更新：2026-07-29

「今どこまで終わっていて、次に何をするか」を残すもの。設計の背景は
[ARCHITECTURE.md](./ARCHITECTURE.md)、立ち上げ手順は [README.md](../README.md) を参照。

---

## 進捗サマリ

フェーズ1〜5の主要機能は完了。残りはUIの最終調整とデプロイ確認。

| フェーズ | 内容 | 状態 |
|---|---|---|
| 0 | 足場（Next.js 16 / React 19 / Tailwind v4）+ デザイントークン | ✅ 完了 |
| 0 | 画面A/B/C の UI（ピクセル忠実） | ✅ 完了 |
| 0 | Supabaseスキーマ + RLS全拒否 + 追記専用トリガー | ✅ 完了 |
| 0 | 管理画面の認証（Supabase Auth・2層防御） | ✅ 完了 |
| 1 | 画面B を実データ接続（ES記入・保存・提出） | ✅ 完了 |
| 2 | 管理ドロワーを実データ接続（ES・発話ログ） | ✅ 完了 |
| 3 | 画面C の面接セッション土台（session作成・スナップショット・終了） | ✅ 完了 |
| 4 | OpenAI Realtime API 接続（音声往復・transcript保存） | ✅ 完了 |
| 5 | 仕上げ（CSV・検索/フィルタ・必須チェック） | ✅ 完了 |
| 5 | 仕上げ（エラー/ローディングUI） | ⬜ 未着手 |
| 5 | デプロイ（Vercel） | 🟨 手順書のみ（[DEPLOY.md](./DEPLOY.md)） |

Git：`main` は GitHub `ginga0053/intervia`（Private）に push 済み。
`companies` 廃止（0005）後、Realtime APIの利用制限とトークン有効期限（0006）を追加。

---

## 動く状態（実データで検証済み）

- **画面A `/admin`**：ログイン必須。応募者一覧、追加（→ ES記入URL発行）、詳細ドロワー
  （ESタブ・発話ログタブ、実データ表示）。
- **画面B `/es/{token}`**：トークン検証（無効→404、提出済→「提出済み」画面）、
  下書き自動保存、提出（→ status=submitted、面接URL発行、ESトークン無効化）。
- **画面C `/iv/{token}`**：トークン検証、開くと session 作成＋ESスナップショット固定、
  質問はテンプレートから、終了（→ session完了、応募者done、面接トークン無効化）。
  音声はOpenAI Realtime APIへWebRTC接続し、文字起こしを保存する。

---

## フェーズ4（OpenAI Realtime API）

エフェメラルトークン発行（`POST /api/realtime/session`）→ WebRTC 接続 → 音声往復 →
transcript 追記保存まで通しで動作。2026-07-29 のセッションで、`interview_transcripts` に
発話5件（assistant / applicant 混在、`seq` 連番、`started_at_ms` 付き）が保存済み。

### 残っている確認事項

- 疎通確認用の認可なしテストルートは削除済み。本番用 `/api/realtime/session` は
  ivトークン検証、最大5回・10秒間隔のDB制限、リクエストサイズ制限を行う。
- 応募者の発話の文字起こし精度が低い件（英語化する "Good." / "Hmm" を含む）は
  `whisper-1` → `gpt-live-transcribe` への変更で対処した（`languages: ["ja"]`、
  録音状況を説明する `prompt`、ESから抽出した固有名詞の `keywords` を併せて指定）。
  セッション発行APIがこの設定を受理することは確認済み（応答に `model` と
  `languages: ["ja"]` が反映される）。ただし応答には `keywords` と `delay` が
  含まれないため、これらが実際に効いているかは不明。**実際の音声での精度向上は未検証**。
  差し戻す場合は `OPENAI_TRANSCRIBE_MODEL` で旧モデルを指定できる。
- AI発話中はマイクトラックを切っている（`interview.ts` の `setMicEnabled(false)`）。
  応募者が言い終わりに被せて話し始めると発話の頭が送信されず、文字起こしが崩れる。
  ブラウザのAEC（`getUserMedia` に `echoCancellation` を明示）に任せてミュートを
  廃止すれば解消するはずだが、面接の進行挙動が変わるため未着手。
- アシスタントが同じ質問を繰り返す挙動が1度出ている（seq 1 と 2）。

## 次にやること：フェーズ5（仕上げ）

- ✅ CSV出力（`src/lib/csv.ts`。BOM付きUTF-8 + CRLF で Excel 対応。絞り込み後の行のみ出力）
- ✅ 氏名検索 / ステータスフィルタ（`filterApplicants`。空白を無視して氏名を部分一致）
- ✅ ES必須項目の未入力チェック（セクション移動時と提出時。提出時は最初の不備セクションへ戻す）
- ⬜ エラー・ローディングUIの整備
- 🟨 Vercel デプロイ：手順は [DEPLOY.md](./DEPLOY.md) にまとめた。Vercel 側の
  プロジェクト作成・環境変数投入・`NEXT_PUBLIC_APP_URL` の差し替えは未実施。

---

## 別PCへの引き継ぎ手順

`.claude` のコピーでは引き継げない（メモリは絶対パスに紐づき、秘密キーやコードは含まれない）。
以下で引き継ぐ。

1. **`git clone`**（コード + `supabase/migrations/` + `docs/` が付いてくる）
2. **Node.js 22以上**を用意（20だと起動しない）。`cd web && npm install`
3. **`web/.env.local` を安全な経路で手渡し**（パスワードマネージャ等。gitには無い、
   メールやチャットに貼らない）。雛形は `web/.env.local.example`
4. **Supabase / OpenAI は同じクラウドアカウント／同じキーを使う**。DBと認証ユーザーは
   クラウド側にあるので、同じキーなら自動的に引き継がれる（新規プロジェクトを作る場合のみ
   `supabase/migrations/` を 0001→0006 の順に流し、seed.sql を実行）
5. `npm run dev` で起動

### 詰まりやすい点

- **Node 20 で起動 → `lightningcss` や WebSocket のエラー。** Node 22+ に上げる。
  WSLとWindowsで node_modules を共有すると native モジュールが不一致になるので、
  **開発するOSを片方に統一**し、そのOSで `npm install` する。
- **ログインできない** → Supabase ダッシュボードで、対象ユーザーの Auto Confirm が
  有効か（`Authentication → Users`）、新規登録がオフか（`Sign In / Providers → Email`）を確認。
- **git push で認証エラー** → GitHub は PAT（Personal Access Token）が必要。
  commit email は noreply（`39580427+ginga0053@users.noreply.github.com`）を設定済み。

---

## 未検証・既知の割り切り

- ログインの成功パス、各画面の**見た目の最終確認はユーザーの目視で実施**している
  （アシスタントはパスワード入力・スクリーンショットが不安定なため）。
- ES必須項目、型、文字数、全体サイズはクライアントとサーバーの両方で検証する。
- Realtimeの音声・氏名・ESの外部送信は開始前に説明し、明示的な操作後にのみ接続する。
- `applicants.status` の `scheduled` は enum にあるが MVP では未使用
  （提出後 submitted → 面接後 done と遷移）。
- ドロワーのESタブは、プロトタイプの「固定6項目の抜粋」ではなく**提出された全ESを
  セクション別に表示**する仕様に変更済み（実データが入るため）。
