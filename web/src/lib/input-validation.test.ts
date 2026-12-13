import assert from "node:assert/strict";
import test from "node:test";
import { ES_SECTIONS, emptyDraft, type EsDraft } from "./es-form";
import {
  InputValidationError,
  requireAccessToken,
  requireEsDraft,
  requireTranscript,
} from "./input-validation";

function completeDraft(): EsDraft {
  const draft = emptyDraft();
  for (const section of ES_SECTIONS) {
    for (const field of section.fields) {
      if (!field.required) continue;
      if (field.type === "input" || field.type === "area") draft.text[field.id] = "入力済み";
      if (field.type === "seg") draft.choice[field.id] = 0;
      if (field.type === "chips") draft.multi[field.id] = [0];
    }
  }
  return draft;
}

test("43文字のbase64urlトークンだけを受け付ける", () => {
  const token = "a".repeat(43);
  assert.equal(requireAccessToken(token), token);
  assert.throws(() => requireAccessToken("short"), InputValidationError);
  assert.throws(() => requireAccessToken(`${"a".repeat(42)}!`), InputValidationError);
});

test("提出時は必須項目をサーバー側でも検証する", () => {
  assert.throws(
    () => requireEsDraft(emptyDraft(), { complete: true }),
    /必須項目/,
  );
  assert.deepEqual(
    requireEsDraft(completeDraft(), { complete: true }),
    completeDraft(),
  );
});

test("ESの未知項目と文字数超過を拒否する", () => {
  const unknown = completeDraft();
  unknown.text.notAField = "value";
  assert.throws(() => requireEsDraft(unknown), /不正な項目/);

  const tooLong = completeDraft();
  tooLong.text.schoolReason = "x".repeat(401);
  assert.throws(() => requireEsDraft(tooLong), /400文字以内/);
});

test("発話のrole、長さ、時刻を検証する", () => {
  assert.deepEqual(requireTranscript("assistant", "こんにちは", 100), {
    role: "assistant",
    text: "こんにちは",
    startedAtMs: 100,
  });
  assert.throws(() => requireTranscript("admin", "x", 0), /発話者/);
  assert.throws(() => requireTranscript("applicant", "", 0), /長さ/);
  assert.throws(() => requireTranscript("applicant", "x", -1), /発話時刻/);
});
