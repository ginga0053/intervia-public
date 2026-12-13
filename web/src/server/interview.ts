import "server-only";

import { esToMarkdown } from "@/lib/applicant-detail";
import {
  requireAccessToken,
  requireTranscript,
} from "@/lib/input-validation";
import { getServiceClient } from "@/lib/supabase/server";

/**
 * 画面C（面接）の応募者側データアクセス。ログインは無く、面接トークンの所持が
 * 唯一の認可。検証はこのサーバーモジュールで行う。
 */

const REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2.1";
// 文字起こしは会話モード向けの gpt-live-transcribe。旧 whisper-1 は日本語の短い
// 相槌を英語と誤判定する（"はい" → "Good."）ため使わない。env で差し戻せる。
const TRANSCRIBE_MODEL =
  process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-live-transcribe";
const COMPANY = "ABC株式会社";

export type IvAccess =
  | { status: "invalid" }
  | { status: "ended" }
  | { status: "active"; applicantName: string; questions: string[] };

/** 画面Cの初期表示用。トークンから応募者名と質問リストを解決する。 */
export async function resolveIvAccess(token: string): Promise<IvAccess> {
  const supabase = getServiceClient();

  const { data: tokenRow } = await supabase
    .from("access_tokens")
    .select("applicant_id, revoked_at, expires_at, applicants(full_name)")
    .eq("token", token)
    .eq("kind", "iv")
    .maybeSingle();

  if (!tokenRow) return { status: "invalid" };
  if (
    tokenRow.revoked_at ||
    (tokenRow.expires_at && new Date(tokenRow.expires_at).getTime() <= Date.now())
  ) return { status: "ended" };

  const applicantName = tokenRow.applicants?.full_name ?? "";

  // MVPはテンプレート1件のみ（supabase/seed.sql で投入）。
  const { data: template } = await supabase
    .from("interview_templates")
    .select("questions_json")
    .limit(1)
    .maybeSingle();

  return {
    status: "active",
    applicantName,
    questions: template?.questions_json ?? [],
  };
}

/**
 * 面接セッションを get-or-create し、{ id, esMarkdown } を返す。
 * 面接開始時点で ES を Markdown 化してスナップショット固定する。リロードでは
 * 既存の進行中セッションを返す（二重生成しない）。
 */
async function ensureSession(
  applicantId: string,
): Promise<{ id: string; esMarkdown: string }> {
  const supabase = getServiceClient();

  const { data: existing } = await supabase
    .from("interview_sessions")
    .select("id, es_markdown_snapshot")
    .eq("applicant_id", applicantId)
    .in("status", ["created", "in_progress"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) {
    return { id: existing.id, esMarkdown: existing.es_markdown_snapshot ?? "" };
  }

  const { data: es } = await supabase
    .from("es_responses")
    .select("data_jsonb")
    .eq("applicant_id", applicantId)
    .maybeSingle();

  const { data: template } = await supabase
    .from("interview_templates")
    .select("id")
    .limit(1)
    .maybeSingle();

  const esMarkdown = esToMarkdown(es?.data_jsonb ?? null);

  const { data: created } = await supabase
    .from("interview_sessions")
    .insert({
      applicant_id: applicantId,
      template_id: template?.id ?? null,
      es_markdown_snapshot: esMarkdown,
      status: "in_progress",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  return { id: created?.id ?? "", esMarkdown };
}

/** AI面接官へのシステムプロンプト。質問リストとESスナップショットを注入する。 */
function buildInstructions(questions: string[], esMarkdown: string): string {
  const questionList = questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
  return [
    `あなたは「${COMPANY}」の新卒採用における一次面接を担当するAI面接官です。`,
    "日本語で、丁寧でフォーマルな人事担当者の口調で面接を進めてください。",
    "以下の質問を上から順に、必ず1問ずつ尋ねてください。応募者の回答に応じて",
    "短い相槌や軽い深掘りは構いませんが、質問リストに沿って進行し、最後は感謝を述べて締めてください。",
    "一度に複数の質問を並べないこと。",
    "",
    "# 面接の質問",
    questionList || "（質問は設定されていません。一般的な面接を行ってください）",
    "",
    "# 応募者のエントリーシート（参考情報。面接の文脈として活用してよい）",
    esMarkdown || "（エントリーシートの記入内容はありません）",
    "",
    "まずは簡単な挨拶をしてから、最初の質問を始めてください。",
  ].join("\n");
}

/**
 * 文字起こしのヒントに渡す固有名詞を ES と質問文から拾う。形態素解析は入れず、
 * 誤変換が実際に起きる語 —— カタカナ語・英数字の略称・組織名 —— に絞る。漢字の
 * 連続は「志望動機」のような一般名詞まで拾ってヒントが薄まるので対象外にした。
 */
/**
 * 組織名。誤変換の実害が最も大きい一方でESには一度しか出てこないので、頻度順に
 * 混ぜると埋もれる。別枠にして一般語より先に取る。ひらがなを含めないのは
 * 「株式会社リクルートの長期イン」のように助詞をまたいで飲み込むため。
 */
const ORG_PATTERNS = [
  /株式会社[一-龥ァ-ヴーA-Za-z0-9]{1,10}/g,
  /[一-龥ァ-ヴーA-Za-z0-9]{2,10}(?:株式会社|大学院|大学|学部|学科|研究室|サークル)/g,
];

/** 一般語彙。枠が余った分だけ出現回数の多い順に拾う。 */
const TERM_PATTERNS = [
  /[ァ-ヴー]{3,}/g, // カタカナ語（インターンシップ、サプライチェーン）
  /[A-Za-z][A-Za-z0-9.+#&-]+/g, // 英字の略称・技術名（TOEIC、AWS、C++）
];

/** ヒントは多すぎると1語あたりの効きが薄れるため上限を設ける。 */
const KEYWORD_LIMIT = 32;

/** パターン群に一致した語を、出現回数の多い順に返す。 */
function collect(patterns: RegExp[], source: string): string[] {
  const counts = new Map<string, number>();
  for (const pattern of patterns) {
    for (const [match] of source.matchAll(pattern)) {
      counts.set(match, (counts.get(match) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort(([, a], [, b]) => b - a)
    .map(([word]) => word);
}

function extractKeywords(
  applicantName: string,
  questions: string[],
  esMarkdown: string,
): string[] {
  // 「## 見出し」「**項目名**」はESテンプレート固定の文言で応募者の語彙ではない。
  // 残すと「自己PR」「ガクチカ」のようなラベル由来の語でヒント枠が埋まる。
  const body = esMarkdown
    .replace(/^#+ .*$/gm, "")
    .replace(/\*\*.*?\*\*/g, "");
  const source = [body, ...questions].join("\n");

  // 応募者名と社名は最も誤変換されやすく、かつ本文からは拾えない（漢字のみで
  // パターンに掛からない）ため、頻度に関係なく先頭に固定する。
  const pinned = [applicantName, COMPANY].filter(Boolean);

  return [
    ...new Set([
      ...pinned,
      ...collect(ORG_PATTERNS, source),
      ...collect(TERM_PATTERNS, source),
    ]),
  ].slice(0, KEYWORD_LIMIT);
}

/** 録音状況の説明。何の音声かを先に伝えると短い発話の精度が上がる。 */
function buildTranscriptionPrompt(applicantName: string): string {
  return [
    `${COMPANY}の新卒採用における一次面接の録音。`,
    applicantName ? `応募者は${applicantName}。` : "",
    "応募者が志望動機・学生時代の経験・自己PRを日本語の敬語で話す。",
    "「はい」「なるほど」「えーと」のような短い相槌や言い淀みが頻繁に入るが、",
    "いずれも日本語であり、英語として書き起こさないこと。",
  ].join("");
}

export type RealtimeSession = {
  ephemeralToken: string;
  model: string;
  sessionId: string;
};

/**
 * Realtime 用のエフェメラルトークンを発行する。本番APIキーはここ（サーバー）に
 * とどめ、クライアントには短命トークンだけを渡す。システムプロンプトには面接の
 * 質問リストとESスナップショットを注入し、ユーザー音声の文字起こしも有効化する。
 */
export async function createRealtimeSession(
  tokenValue: unknown,
): Promise<RealtimeSession> {
  const token = requireAccessToken(tokenValue);

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY が設定されていません。");
  }

  // 発行回数（最大5回）と10秒のクールダウンをDBで原子的に検証する。
  // 複数のVercelインスタンスから同時に呼ばれても制限が抜けない。
  const supabase = getServiceClient();
  const { data: applicantId, error: issueError } = await supabase.rpc(
    "issue_realtime_session",
    { p_token: token },
  );
  if (issueError || !applicantId) {
    throw new Error("面接URLが無効か、セッション発行回数の上限に達しました。");
  }

  const { id: sessionId, esMarkdown } = await ensureSession(applicantId);

  const { applicantName, questions } = await resolveIvAccess(token).then(
    (access) =>
      access.status === "active"
        ? access
        : { applicantName: "", questions: [] as string[] },
  );

  const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      session: {
        type: "realtime",
        model: REALTIME_MODEL,
        instructions: buildInstructions(questions, esMarkdown),
        audio: {
          input: {
            // languages を省くと言語が自動判定され、「はい」「うーん」のような短い
            // 相槌を英語と誤判定して "Good." / "Hmm" と書き起こす。面接は日本語固定。
            // prompt と keywords は文字起こし専用の文脈ヒントで、面接官への
            // instructions とは別系統。ES から拾った固有名詞をここに流している。
            transcription: {
              model: TRANSCRIBE_MODEL,
              languages: ["ja"],
              prompt: buildTranscriptionPrompt(applicantName),
              keywords: extractKeywords(applicantName, questions, esMarkdown),
              delay: "low",
            },
            // 既定の server_vad は無音 500ms でターン終了とみなすため、「えーと……」
            // のような考える間で AI が回答に被せてくる。semantic_vad は発話内容から
            // 言い終わったかを判定し、eagerness: "low" が最も長く待つ設定。
            turn_detection: { type: "semantic_vad", eagerness: "low" },
          },
          output: { voice: "marin" },
        },
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `Realtimeセッションの発行に失敗しました: ${JSON.stringify(data)}`,
    );
  }

  const ephemeralToken: string | undefined =
    data.value ?? data.client_secret?.value;
  if (!ephemeralToken) {
    throw new Error("エフェメラルトークンが応答に含まれていません。");
  }

  return {
    ephemeralToken,
    model: data.session?.model ?? REALTIME_MODEL,
    sessionId,
  };
}

/**
 * 発話を interview_transcripts に追記する（append-only）。
 * seq はサーバー側で採番する。面接終了後（トークン無効化後）は黙って無視する。
 */
export async function appendTranscript(
  tokenValue: unknown,
  roleValue: unknown,
  textValue: unknown,
  startedAtMsValue: unknown,
): Promise<void> {
  const token = requireAccessToken(tokenValue);
  const { role, text, startedAtMs } = requireTranscript(
    roleValue,
    textValue,
    startedAtMsValue,
  );
  const supabase = getServiceClient();
  const { error } = await supabase.rpc("append_interview_transcript", {
    p_token: token,
    p_role: role,
    p_text: text,
    p_started_at_ms: startedAtMs,
  });
  if (error) throw new Error("発話ログを保存できませんでした。");
}

/**
 * 面接を終了する。セッション完了・応募者done・面接トークン無効化を
 * DB関数 complete_interview で原子的に行う（冪等）。
 */
export async function endInterviewSession(tokenValue: unknown): Promise<void> {
  const token = requireAccessToken(tokenValue);
  const supabase = getServiceClient();
  const { data: active } = await supabase
    .from("access_tokens")
    .select("expires_at, revoked_at")
    .eq("token", token)
    .eq("kind", "iv")
    .maybeSingle();
  if (
    !active ||
    active.revoked_at ||
    (active.expires_at && new Date(active.expires_at).getTime() <= Date.now())
  ) return;
  const { error } = await supabase.rpc("complete_interview", {
    p_token: token,
  });
  if (error) throw new Error(`面接の終了処理に失敗しました: ${error.message}`);
}
