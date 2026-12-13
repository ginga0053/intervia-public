"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { appendTranscriptAction } from "@/app/iv/[token]/actions";

/**
 * 面接セッションの状態。
 *
 * MVPでは自動進行のデモだが、本番では OpenAI Realtime API のサーバーイベントに
 * 対応づける：
 *   speaking  ← response.audio.*（AI発話中）
 *   listening ← input_audio_buffer.speech_started / speech_stopped（ユーザー発話）
 * 差し替えは useMockInterviewSession を useRealtimeInterviewSession に置き換える
 * 一点で済むよう、UI側はこのフックの戻り値だけに依存させている。
 */
export type InterviewPhase = "speaking" | "listening";

/** 面接テンプレートの質問。本番では interview_templates.questions_json から取得する。 */
export const QUESTIONS = [
  "本日はお時間をいただきありがとうございます。まず、自己紹介と志望動機を簡単にお聞かせください。",
  "エントリーシートに記載の卒業研究テーマについて、詳しく教えていただけますか。",
  "エントリーシートに、生成AIを自己学習に活用されたとありますね。具体的にどのような場面で、どのように活用されたか教えていただけますか。",
  "これまでで最も苦労した経験と、それをどう乗り越えたかを教えてください。",
  "これまでにチーム開発の経験はありますか。",
  "入社する会社を決めるにあたって重視していることを、優先順位順に教えてください。",
  "当社の志望順位と、その理由をお聞かせください。",
];

/** プロトタイプの会話ループ間隔。 */
const PHASE_INTERVAL_MS = 3200;

export function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export type InterviewSession = {
  phase: InterviewPhase;
  questionIndex: number;
  question: string;
  elapsed: string;
  totalQuestions: number;
};

/**
 * 面接の進行状態を返す。MVPは自動進行のデモ。
 * @param questionList 面接テンプレートの質問。空なら組み込みのデモ質問を使う。
 */
export function useMockInterviewSession(
  questionList: string[],
): InterviewSession {
  const questions = questionList.length ? questionList : QUESTIONS;
  const total = questions.length;

  const [{ phase, questionIndex }, setProgress] = useState<{
    phase: InterviewPhase;
    questionIndex: number;
  }>({ phase: "speaking", questionIndex: 0 });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    // speaking → listening → 次の質問、を繰り返すデモループ
    const conversation = setInterval(() => {
      setProgress((current) =>
        current.phase === "speaking"
          ? { ...current, phase: "listening" }
          : {
              phase: "speaking",
              questionIndex: (current.questionIndex + 1) % total,
            },
      );
    }, PHASE_INTERVAL_MS);

    const clock = setInterval(
      () => setElapsedSeconds((seconds) => seconds + 1),
      1000,
    );

    return () => {
      clearInterval(conversation);
      clearInterval(clock);
    };
  }, [total]);

  return {
    phase,
    questionIndex,
    question: questions[questionIndex],
    elapsed: formatElapsed(elapsedSeconds),
    totalQuestions: total,
  };
}

// -----------------------------------------------------------------------------
// 本番：OpenAI Realtime API に WebRTC で接続する。
// イベント名は疎通テストで実測したものに対応づけている。
// -----------------------------------------------------------------------------

export type RealtimeConnection = "connecting" | "connected" | "error";

export type RealtimeInterview = {
  session: InterviewSession;
  connection: RealtimeConnection;
  error: string | null;
  disconnect: () => void;
};

/** データチャネルで受け取るサーバーイベント（使うフィールドだけ緩く型付け）。 */
type RealtimeEvent = {
  type?: string;
  delta?: string;
  transcript?: string;
};

export function useRealtimeInterviewSession(
  token: string,
  questionList: string[],
): RealtimeInterview {
  const total = questionList.length || QUESTIONS.length;

  const [phase, setPhase] = useState<InterviewPhase>("speaking");
  const [assistantText, setAssistantText] = useState("");
  const [turnCount, setTurnCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [connection, setConnection] = useState<RealtimeConnection>("connecting");
  const [error, setError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const startRef = useRef(0);
  const assistantBufRef = useRef("");

  const disconnect = useCallback(() => {
    pcRef.current?.getSenders().forEach((sender) => sender.track?.stop());
    pcRef.current?.close();
    pcRef.current = null;
    micTrackRef.current = null;
    audioElRef.current?.remove();
    audioElRef.current = null;
  }, []);

  useEffect(() => {
    let cancelled = false;
    let clock: ReturnType<typeof setInterval> | null = null;

    const elapsedMs = () => (startRef.current ? Date.now() - startRef.current : 0);

    /**
     * AI発話中はマイクを送らない。スピーカー再生だとAI自身の声が回り込んで
     * VADを誤発火させ、応募者の発話が途中で切られる原因になるため。
     * 副作用として、AIが話している間の割り込み（バージイン）はできなくなる。
     */
    const setMicEnabled = (enabled: boolean) => {
      const track = micTrackRef.current;
      if (track) track.enabled = enabled;
    };

    function handleEvent(raw: string) {
      let event: RealtimeEvent;
      try {
        event = JSON.parse(raw) as RealtimeEvent;
      } catch {
        return;
      }

      switch (event.type) {
        case "output_audio_buffer.started":
          setPhase("speaking");
          setMicEnabled(false);
          break;
        // cleared は応答が中断・破棄されたとき。stopped が来ないままになるので、
        // ここでもマイクを戻さないと以降ずっと無音を送り続けることになる。
        case "output_audio_buffer.stopped":
        case "output_audio_buffer.cleared":
          setPhase("listening");
          setMicEnabled(true);
          break;
        case "input_audio_buffer.speech_started":
          setPhase("listening");
          break;
        case "response.output_audio_transcript.delta":
          assistantBufRef.current += event.delta ?? "";
          setAssistantText(assistantBufRef.current);
          break;
        case "response.output_audio_transcript.done": {
          const text = event.transcript ?? assistantBufRef.current;
          assistantBufRef.current = "";
          if (text) {
            setAssistantText(text);
            setTurnCount((n) => n + 1);
            void appendTranscriptAction(token, "assistant", text, elapsedMs());
          }
          break;
        }
        case "conversation.item.input_audio_transcription.completed": {
          const text = event.transcript ?? "";
          // 応募者の発話は画面には出さず、記録だけ残す。
          if (text) {
            void appendTranscriptAction(token, "applicant", text, elapsedMs());
          }
          break;
        }
      }
    }

    async function connect() {
      try {
        const res = await fetch("/api/realtime/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        // ルートが404のときはNextのHTMLが返るため、JSONとして読む前に確認する
        // （そのまま res.json() すると "Unexpected token '<'" になり原因が読めない）。
        if (!res.headers.get("content-type")?.includes("application/json")) {
          throw new Error(
            `セッションの発行に失敗しました（サーバー応答 ${res.status}）。開発サーバーを再起動してください。`,
          );
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "セッションの発行に失敗しました。");
        }
        if (cancelled) return;

        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        // AIの音声を再生する要素（DOMに載せないと再生されない環境があるため body に付ける）
        const audioEl = document.createElement("audio");
        audioEl.autoplay = true;
        audioEl.style.display = "none";
        document.body.appendChild(audioEl);
        audioElRef.current = audioEl;
        pc.addEventListener("track", (e) => {
          audioEl.srcObject = e.streams[0];
        });

        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          mic.getTracks().forEach((t) => t.stop());
          return;
        }
        // AI発話中に閉じられるよう、トラックを保持しておく（handleEvent 参照）。
        const micTrack = mic.getTracks()[0];
        micTrackRef.current = micTrack;
        pc.addTrack(micTrack);

        const dc = pc.createDataChannel("oai-events");
        dc.addEventListener("open", () => {
          // AI面接官から話し始めてもらう
          dc.send(JSON.stringify({ type: "response.create" }));
        });
        dc.addEventListener("message", (e) => handleEvent(e.data as string));

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const sdpRes = await fetch("https://api.openai.com/v1/realtime/calls", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${data.ephemeralToken}`,
            "Content-Type": "application/sdp",
          },
          body: offer.sdp,
        });
        if (!sdpRes.ok) {
          throw new Error("音声接続の確立に失敗しました。");
        }
        const answerSdp = await sdpRes.text();
        if (cancelled) return;
        await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

        startRef.current = Date.now();
        setConnection("connected");
        clock = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
      } catch (cause) {
        if (cancelled) return;
        setConnection("error");
        setError(
          cause instanceof Error
            ? cause.message
            : "面接への接続に失敗しました。マイクの許可を確認してください。",
        );
      }
    }

    void connect();

    return () => {
      cancelled = true;
      if (clock) clearInterval(clock);
      disconnect();
    };
  }, [token, disconnect]);

  const questionIndex = Math.max(0, Math.min(turnCount - 1, total - 1));

  return {
    session: {
      phase,
      questionIndex,
      question: assistantText || "面接官からの発話をお待ちください…",
      elapsed: formatElapsed(elapsedSeconds),
      totalQuestions: total,
    },
    connection,
    error,
    disconnect,
  };
}
