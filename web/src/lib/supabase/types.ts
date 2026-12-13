/**
 * データベースの型定義。
 * supabase/migrations/0001_initial_schema.sql と手で対応させている。
 * スキーマを変更したらこのファイルも必ず更新すること。
 */

export type ApplicantStatus =
  | "unsubmitted"
  | "submitted"
  | "scheduled"
  | "done";

export type AccessTokenKind = "es" | "iv";

export type InterviewSessionStatus =
  | "created"
  | "in_progress"
  | "completed"
  | "aborted";

export type TranscriptRole = "assistant" | "applicant";

type Timestamps = {
  created_at: string;
};

export type InterviewTemplateRow = Timestamps & {
  id: string;
  name: string;
  questions_json: string[];
};

export type ApplicantRow = Timestamps & {
  id: string;
  full_name: string;
  gender: string | null;
  birth_date: string | null;
  scheduled_at: string | null;
  status: ApplicantStatus;
  updated_at: string;
};

export type AccessTokenRow = Timestamps & {
  id: string;
  applicant_id: string;
  kind: AccessTokenKind;
  token: string;
  expires_at: string | null;
  used_at: string | null;
  revoked_at: string | null;
  realtime_issued_count: number;
  realtime_last_issued_at: string | null;
};

export type EsResponseRow = Timestamps & {
  id: string;
  applicant_id: string;
  data_jsonb: Record<string, unknown>;
  submitted_at: string | null;
  updated_at: string;
};

export type InterviewSessionRow = Timestamps & {
  id: string;
  applicant_id: string;
  template_id: string | null;
  es_markdown_snapshot: string | null;
  status: InterviewSessionStatus;
  started_at: string | null;
  ended_at: string | null;
};

export type InterviewTranscriptRow = Timestamps & {
  id: string;
  session_id: string;
  seq: number;
  role: TranscriptRole;
  text: string;
  started_at_ms: number | null;
  ended_at_ms: number | null;
};

/**
 * 外部キーの定義。supabase-js の GenericTable が Relationships を必須にしており、
 * 埋め込みクエリ（applicants から access_tokens を引く等）の型解決にも使われる。
 * 省略すると型が never に落ちるので、FK を足したらここにも追記すること。
 */
type Relationship<
  Name extends string,
  Column extends string,
  Referenced extends string,
> = {
  foreignKeyName: Name;
  columns: [Column];
  isOneToOne: false;
  referencedRelation: Referenced;
  referencedColumns: ["id"];
};

export type Database = {
  public: {
    Tables: {
      interview_templates: {
        Row: InterviewTemplateRow;
        Insert: Omit<InterviewTemplateRow, "id" | "created_at"> &
          Partial<Pick<InterviewTemplateRow, "id">>;
        Update: Partial<InterviewTemplateRow>;
        Relationships: [];
      };
      applicants: {
        Row: ApplicantRow;
        Insert: Omit<
          ApplicantRow,
          "id" | "created_at" | "updated_at" | "status"
        > &
          Partial<Pick<ApplicantRow, "id" | "status">>;
        Update: Partial<ApplicantRow>;
        Relationships: [];
      };
      access_tokens: {
        Row: AccessTokenRow;
        Insert: Omit<
          AccessTokenRow,
          "id" | "created_at" | "realtime_issued_count" | "realtime_last_issued_at"
        > &
          Partial<
            Pick<
              AccessTokenRow,
              "id" | "realtime_issued_count" | "realtime_last_issued_at"
            >
          >;
        Update: Partial<AccessTokenRow>;
        Relationships: [
          Relationship<
            "access_tokens_applicant_id_fkey",
            "applicant_id",
            "applicants"
          >,
        ];
      };
      es_responses: {
        Row: EsResponseRow;
        // applicant_id のみ必須。data_jsonb はデフォルト、submitted_at は NULL可
        // なので省略できる（下書き保存では submitted_at を触らない）。
        Insert: Omit<
          EsResponseRow,
          "id" | "created_at" | "updated_at" | "data_jsonb" | "submitted_at"
        > &
          Partial<
            Pick<EsResponseRow, "id" | "data_jsonb" | "submitted_at">
          >;
        Update: Partial<EsResponseRow>;
        Relationships: [
          Relationship<
            "es_responses_applicant_id_fkey",
            "applicant_id",
            "applicants"
          >,
        ];
      };
      interview_sessions: {
        Row: InterviewSessionRow;
        // applicant_id のみ必須。他は NULL可 or デフォルトありなので省略できる。
        Insert: Pick<InterviewSessionRow, "applicant_id"> &
          Partial<Omit<InterviewSessionRow, "applicant_id" | "created_at">>;
        Update: Partial<InterviewSessionRow>;
        Relationships: [
          Relationship<
            "interview_sessions_applicant_id_fkey",
            "applicant_id",
            "applicants"
          >,
          Relationship<
            "interview_sessions_template_id_fkey",
            "template_id",
            "interview_templates"
          >,
        ];
      };
      interview_transcripts: {
        Row: InterviewTranscriptRow;
        // append-only。Update / Delete は DB トリガーで拒否される。
        // started_at_ms / ended_at_ms は NULL可なので省略できる。
        Insert: Omit<
          InterviewTranscriptRow,
          "id" | "created_at" | "started_at_ms" | "ended_at_ms"
        > &
          Partial<
            Pick<
              InterviewTranscriptRow,
              "id" | "started_at_ms" | "ended_at_ms"
            >
          >;
        Update: never;
        Relationships: [
          Relationship<
            "interview_transcripts_session_id_fkey",
            "session_id",
            "interview_sessions"
          >,
        ];
      };
    };
    Views: Record<never, never>;
    Functions: {
      purge_applicant: {
        Args: { target: string };
        Returns: undefined;
      };
      submit_es: {
        Args: {
          p_token: string;
          p_data: Record<string, unknown>;
          p_iv_token: string;
        };
        Returns: undefined;
      };
      complete_interview: {
        Args: { p_token: string };
        Returns: undefined;
      };
      issue_realtime_session: {
        Args: { p_token: string };
        Returns: string;
      };
      append_interview_transcript: {
        Args: {
          p_token: string;
          p_role: TranscriptRole;
          p_text: string;
          p_started_at_ms: number;
        };
        Returns: undefined;
      };
    };
    Enums: {
      applicant_status: ApplicantStatus;
      access_token_kind: AccessTokenKind;
      interview_session_status: InterviewSessionStatus;
      transcript_role: TranscriptRole;
    };
    CompositeTypes: Record<never, never>;
  };
};
