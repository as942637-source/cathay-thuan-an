/**
 * Personal-data minimisation for AI processing.
 * Contact details are captured server-side by regex and stored in our database;
 * the copy of a message sent to the external LLM has them replaced by placeholders.
 * This keeps phone numbers, e-mails and ID numbers out of cross-border AI processing.
 */

// Vietnamese mobile/landline: 0xxxxxxxxx or +84 / 84 prefix, with optional spaces, dots or dashes.
const PHONE_RE = /(?<![\d])(?:\+?84|0)(?:[\s.\-]?\d){8,10}(?![\d])/g;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Citizen ID (CCCD, 12 digits) / passport-like numbers — never needed in recruitment chat.
const ID_RE = /(?<![\d])\d{12}(?![\d])|\b[A-Z]\d{7,8}\b/g;
const CARD_RE = /(?<![\d])(?:\d[ -]?){13,19}(?![\d])/g;

export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+84")) d = "0" + d.slice(3);
  else if (d.startsWith("84") && d.length >= 11) d = "0" + d.slice(2);
  return /^0\d{9,10}$/.test(d) ? d : null;
}

export interface Extracted { phones: string[]; emails: string[]; hadIdNumber: boolean }

export function extractContacts(text: string): Extracted {
  const phones = [...new Set((text.match(PHONE_RE) ?? []).map(normalizePhone).filter((x): x is string => !!x))];
  const emails = [...new Set((text.match(EMAIL_RE) ?? []).map((e) => e.toLowerCase()))];
  const withoutPhones = text.replace(PHONE_RE, " ");
  const hadIdNumber = ID_RE.test(withoutPhones);
  ID_RE.lastIndex = 0;
  return { phones, emails, hadIdNumber };
}

export function redact(text: string): string {
  return text
    .replace(EMAIL_RE, "[EMAIL]")
    .replace(PHONE_RE, (m) => (normalizePhone(m) ? "[PHONE]" : m))
    .replace(CARD_RE, (m) => (m.replace(/\D/g, "").length >= 13 ? "[NUMBER]" : m))
    .replace(ID_RE, "[ID_NUMBER]");
}

export function maskPhone(p?: string | null) {
  return p ? p.slice(0, 3) + "****" + p.slice(-3) : null;
}
