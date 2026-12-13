/**
 * エントリーシートのフォーム定義（全6セクション）。
 *
 * プロトタイプの esSections を移植したもの。README の注記どおり、実際のESは
 * さらに項目が多い（免許資格、部活歴、アルバイト歴、成績自己評価、高校時代の
 * 文理選択等）ため、本番では正規化スキーマに全項目を反映する必要がある。
 */

export type EsField =
  | {
      id: string;
      type: "input";
      label: string;
      required: boolean;
      placeholder?: string;
    }
  | { id: string; type: "area"; label: string; required: boolean; max: number }
  | {
      id: string;
      type: "chips";
      label: string;
      required: boolean;
      options: string[];
    }
  | {
      id: string;
      type: "seg";
      label: string;
      required: boolean;
      options: string[];
    };

export type EsSection = {
  /** 見出し用のフルタイトル。 */
  title: string;
  fields: EsField[];
};

export const ES_SECTIONS: EsSection[] = [
  {
    title: "セクション1：基本情報",
    fields: [
      { id: "fullName", type: "input", label: "氏名", required: true },
      {
        id: "gender",
        type: "seg",
        label: "性別",
        required: true,
        options: ["男性", "女性", "回答しない"],
      },
      { id: "birthDate", type: "input", label: "生年月日", required: true },
    ],
  },
  {
    title: "セクション2：学歴・志望理由",
    fields: [
      {
        id: "school",
        type: "input",
        label: "学校名・学部・学科・専攻",
        required: true,
      },
      {
        id: "schoolReason",
        type: "area",
        label: "上記学校・学部・学科・専攻を選んだ理由",
        required: true,
        max: 400,
      },
      {
        id: "researchTheme",
        type: "area",
        label: "所属ゼミ等における研究内容・卒業研究テーマ",
        required: true,
        max: 400,
      },
    ],
  },
  {
    title: "セクション3：プログラミング経験",
    fields: [
      {
        id: "hasProgramming",
        type: "seg",
        label: "プログラミング言語学習の経験はありますか",
        required: true,
        options: ["ある", "ない"],
      },
      {
        id: "languages",
        type: "chips",
        label: "学習経験のある言語（複数選択可）",
        required: false,
        options: [
          "C言語",
          "Java",
          "C++",
          "C#",
          "Python",
          "HTML/CSS",
          "SQL",
          "PHP",
          "JavaScript",
          "TypeScript",
          "Go",
          "Ruby",
          "その他",
        ],
      },
      {
        id: "operatingSystems",
        type: "chips",
        label: "利用したOS（複数選択可）",
        required: false,
        options: ["Windows", "Linux", "Android", "iOS", "MacOS", "Non-OS"],
      },
      {
        id: "devAreas",
        type: "chips",
        label: "開発経験領域（複数選択可）",
        required: false,
        options: [
          "フロント/バックエンド",
          "モバイル",
          "デスクトップ",
          "マイコンボード",
          "制御",
          "通信",
          "計算",
          "AI",
          "ゲーム",
          "その他",
        ],
      },
    ],
  },
  {
    title: "セクション4：自己PR・人物",
    fields: [
      { id: "strongSubject", type: "input", label: "得意科目 / 特技", required: false },
      { id: "hobby", type: "input", label: "趣味", required: false },
      {
        id: "strengthsWeaknesses",
        type: "area",
        label: "長所と短所",
        required: true,
        max: 300,
      },
      {
        id: "relationshipStruggle",
        type: "area",
        label: "人間関係で最も苦労したことと乗り越え方",
        required: true,
        max: 400,
      },
    ],
  },
  {
    title: "セクション5：生成AI・スキル",
    fields: [
      {
        id: "genAiUsage",
        type: "area",
        label: "自己学習における生成AIの利活用事例",
        required: true,
        max: 500,
      },
      {
        id: "genAiEngineer",
        type: "area",
        label:
          "生成AI時代のITエンジニアに求められること（既に行っている事／これから行う事）",
        required: true,
        max: 500,
      },
    ],
  },
  {
    title: "セクション6：希望条件",
    fields: [
      {
        id: "desiredWork",
        type: "chips",
        label: "希望する業務（すべて選択）",
        required: true,
        options: [
          "アプリケーション開発",
          "組込みLinux開発",
          "制御システム開発",
          "車載システム開発",
          "IoTシステム開発",
          "品質向上支援",
          "電子制御HW開発",
          "AIシステム開発",
          "ロボットシステム開発",
        ],
      },
      {
        id: "industryPreference",
        type: "area",
        label: "志望する業界と職種、当社の志望順位",
        required: true,
        max: 300,
      },
    ],
  },
];

export const ES_TOTAL_STEPS = ES_SECTIONS.length;

/** セクションナビ用に「セクションN：」の接頭辞を落とした名称。 */
export function sectionNavLabel(section: EsSection): string {
  return section.title.replace(/^セクション\d+：/, "");
}

/**
 * 下書きの保持形式。フィールド型ごとに値の型が異なるため、
 * ひとつの Record に混在させずに分けて持つ。
 */
export type EsDraft = {
  /** input / area の値 */
  text: Record<string, string>;
  /** seg の選択インデックス */
  choice: Record<string, number>;
  /** chips の選択インデックス配列 */
  multi: Record<string, number[]>;
};

/** 未記入の下書き。新規の応募者ではこれを初期値にする。 */
export function emptyDraft(): EsDraft {
  return { text: {}, choice: {}, multi: {} };
}

/** 必須判定に使う「入力済みか」。型ごとに空の意味が違うので分けて見る。 */
export function isFieldFilled(field: EsField, draft: EsDraft): boolean {
  switch (field.type) {
    case "input":
    case "area":
      return (draft.text[field.id] ?? "").trim() !== "";
    case "seg":
      return draft.choice[field.id] !== undefined;
    case "chips":
      return (draft.multi[field.id] ?? []).length > 0;
  }
}

/** セクション内の未入力の必須項目。空配列なら次へ進める。 */
export function missingRequiredFields(
  section: EsSection,
  draft: EsDraft,
): EsField[] {
  return section.fields.filter(
    (field) => field.required && !isFieldFilled(field, draft),
  );
}

/**
 * 必須項目が埋まっていない最初のセクション番号（1始まり）。
 * すべて埋まっていれば null。提出時に最初の不備へ戻すために使う。
 */
export function firstIncompleteStep(draft: EsDraft): number | null {
  const index = ES_SECTIONS.findIndex(
    (section) => missingRequiredFields(section, draft).length > 0,
  );
  return index === -1 ? null : index + 1;
}

/**
 * es_responses.data_jsonb から下書きを復元する。
 * 保存時に EsDraft の形をそのまま入れているので、欠けたキーだけ補う。
 */
export function draftFromData(data: Record<string, unknown> | null): EsDraft {
  const source = (data ?? {}) as Partial<EsDraft>;
  return {
    text: source.text ?? {},
    choice: source.choice ?? {},
    multi: source.multi ?? {},
  };
}
