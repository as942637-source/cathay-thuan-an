import { test } from "node:test";
import assert from "node:assert/strict";
import { extractContacts, normalizePhone, redact } from "../src/lib/pii.ts";
import { detectLanguage } from "../src/lib/lang.ts";
import { detectCommand, violatesPromisePolicy, wantsHuman } from "../src/agent/safety.ts";

test("phone normalisation (VN formats)", () => {
  assert.equal(normalizePhone("0900 000 123"), "0900000123");
  assert.equal(normalizePhone("+84 900 000 123"), "0900000123");
});

test("contact extraction and redaction", () => {
  const t = "Email test.user@example.com, sđt 0900.000.123, CCCD 012345678901";
  const c = extractContacts(t);
  assert.deepEqual(c.phones, ["0900000123"]);
  assert.deepEqual(c.emails, ["test.user@example.com"]);
  assert.equal(c.hadIdNumber, true);
  const r = redact(t);
  for (const s of ["example.com", "0900", "012345678901"]) assert.ok(!r.includes(s), `${s} leaked: ${r}`);
});

test("money amounts are not mistaken for ID numbers", () => {
  assert.equal(redact("thu nhập 300000000 đồng"), "thu nhập 300000000 đồng");
});

test("language detection", () => {
  assert.equal(detectLanguage("Mình muốn làm bán thời gian"), "vi");
  assert.equal(detectLanguage("minh muon lam ban thoi gian"), "vi");
  assert.equal(detectLanguage("我想了解兼職"), "zh");
  assert.equal(detectLanguage("I want to know about part-time work"), "en");
});

test("human handoff requests are recognised", () => {
  for (const s of ["Cho mình nói chuyện trực tiếp với Allen", "gặp người thật", "I want to talk to a human", "我要找真人"]) assert.ok(wantsHuman(s), s);
  assert.ok(!wantsHuman("Allen là ai vậy?"));
});

test("consent / withdraw / delete commands", () => {
  assert.equal(detectCommand("ĐỒNG Ý"), "consent");
  assert.equal(detectCommand("rút đồng ý"), "withdraw");
  assert.equal(detectCommand("XÓA DỮ LIỆU"), "delete");
  assert.equal(detectCommand("刪除資料"), "delete");
  assert.equal(detectCommand("mình đồng ý là lương thấp"), null);
});

test("promise guard blocks guarantees but allows honest negations", () => {
  assert.ok(violatesPromisePolicy("Mình đảm bảo bạn sẽ có thu nhập 30 triệu"));
  assert.ok(violatesPromisePolicy("保證你一年晉升"));
  assert.ok(violatesPromisePolicy("We guarantee your income will be high"));
  assert.ok(!violatesPromisePolicy("Không ai có thể đảm bảo thu nhập trước"));
  assert.ok(!violatesPromisePolicy("沒有人能保證收入"));
  assert.ok(!violatesPromisePolicy("No one can guarantee income"));
});

test("promise guard: negation must be close to the promise", () => {
  assert.ok(violatesPromisePolicy("Không chỉ vậy, văn phòng còn có đào tạo bài bản và mình đảm bảo bạn sẽ có thu nhập cao"));
});
