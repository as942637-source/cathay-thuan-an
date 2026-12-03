export type Lang = "vi" | "zh" | "en";

const CJK = /[㐀-鿿豈-﫿]/g;
// Letters that only occur in Vietnamese (plus the tone-marked vowels).
const VI = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/gi;
const VI_WORDS = /\b(toi|minh|ban|em|anh|chi|khong|lam|viec|muon|cong|ty|bao|hiem|thu|nhap|xin|chao|duoc|cho|hoi)\b/gi;

/** Detects the language of a message; returns `fallback` when the text is too short or ambiguous. */
export function detectLanguage(text: string, fallback: Lang = "vi"): Lang {
  const t = text.trim();
  if (!t) return fallback;
  const cjk = (t.match(CJK) ?? []).length;
  const vi = (t.match(VI) ?? []).length;
  const letters = (t.match(/[A-Za-z]/g) ?? []).length;
  if (cjk >= 2 && cjk >= vi) return "zh";
  if (vi >= 1) return "vi";
  if (letters >= 6) {
    if ((t.match(VI_WORDS) ?? []).length >= 2) return "vi"; // Vietnamese typed without accents
    return "en";
  }
  return fallback;
}
