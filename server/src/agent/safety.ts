import { fold } from "../services/knowledge.js";

/** MODE B triggers — the candidate asks for a person. Checked BEFORE the AI runs, so it can never be ignored. */
const HUMAN_PATTERNS = [
  /\b(gap|noi chuyen|lien he|goi|chat|nhan tin)( truc tiep)? (voi |cho )?(nguoi that|nhan vien|quan ly|allen|anh allen|chi allen|tu van vien that)\b/,
  /\b(nguoi that|nhan vien that|khong muon (noi chuyen voi|chat voi) (ai|bot|may))\b/,
  /\b(talk|speak|chat) (to|with) (a )?(human|person|real person|manager|allen|someone)\b/,
  /\b(human|real person|live agent|agent please)\b/,
  /(真人|找人|人工|轉接|转接|找經理|找经理|找allen|跟allen|和allen說|和allen聊|聯絡allen|不要機器人|不要机器人)/,
];

export function wantsHuman(text: string): boolean {
  const f = fold(text);
  return HUMAN_PATTERNS.some((re) => re.test(f));
}

export type Command = "consent" | "withdraw" | "delete" | null;

export function detectCommand(text: string): Command {
  const f = fold(text).trim().replace(/[.!。！]+$/, "");
  if (/^(xoa du lieu|xoa du lieu cua toi|delete my data|刪除資料|删除资料|删除我的资料|刪除我的資料)$/.test(f)) return "delete";
  if (/^(rut dong y|rut lai dong y|withdraw consent|撤回同意)$/.test(f)) return "withdraw";
  if (/^(dong y|toi dong y|minh dong y|em dong y|ok dong y|agree|i agree|yes i agree|同意|我同意)$/.test(f)) return "consent";
  return null;
}

/**
 * Output guard. The system prompt forbids promising income, promotion or licence eligibility;
 * this is the second line of defence. A promise that is not negated nearby blocks the reply.
 */
const PROMISES = [
  /(dam bao|cam ket|chac chan|bao dam)\s+(ban\s+)?(se\s+)?(co\s+)?(thu nhap|muc luong|luong|hoa hong|thang tien|len chuc|duoc thang chuc|kiem duoc)/,
  /(thu nhap|luong|hoa hong)\s+(duoc\s+)?(dam bao|bao dam|chac chan|on dinh tuyet doi)/,
  /(chac chan|dam bao)\s+(ban\s+)?(se\s+)?(dau|thi dau|lay duoc chung chi|du dieu kien)/,
  /ban\s+(da\s+)?(hoan toan\s+)?du dieu kien\s+(lam|tro thanh|hanh nghe)\s+(dai ly|tu van)/,
  /(保證|保证|一定|肯定)(你)?(會|会|能|可以)?(有|拿到|賺|赚|月入|收入|升遷|升迁|晉升|晋升|考上|考過|考过|通過|通过|合格)/,
  /(收入|薪水|佣金)(有)?(保證|保证)/,
  /(保證|保证|擔保|担保)(你)?.{0,6}(月入|收入|薪水|佣金|升遷|升迁|晉升|晋升|升主管|考上|考過|考过|通過考試|通过考试|賺|赚)/,
  /你(已經|已经)?(完全)?(符合|具備|具备)(保險)?(代理人|業務員|业务员)(的)?(資格|资格)/,
  /\bguarantee(d|s)?\b.{0,30}\b(income|salary|commission|earn|promotion|pass|licen[cs]e)/,
  /\b(you will (definitely|certainly) (earn|make|be promoted|pass))\b/,
  /\byou are (fully )?(eligible|qualified) to (work|be) (as )?an? (insurance )?agent\b/,
];
// A negation shortly before the matched phrase ("không ai có thể đảm bảo…", "沒有人能保證…", "no one can guarantee…")
// means the reply is the honest answer we want, not a promise.
const NEGATIONS = /(khong|chua|chang|ko\b|无法|無法|不能|不會|不会|不保證|不保证|並非|并非|不是|沒有人|没有人|沒人|没人|未必|\bnot\b|cannot|can't|no one|nobody|never)/;

export function violatesPromisePolicy(reply: string): boolean {
  const f = fold(reply);
  for (const re of PROMISES) {
    const g = new RegExp(re.source, "g");
    let m: RegExpExecArray | null;
    while ((m = g.exec(f))) {
      const before = f.slice(Math.max(0, m.index - 24), m.index);
      if (!NEGATIONS.test(before)) return true;
    }
  }
  return false;
}
