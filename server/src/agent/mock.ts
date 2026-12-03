/**
 * OFFLINE SCRIPTED AGENT (AI_MODE=mock).
 * Used when no ANTHROPIC_API_KEY is configured and in automated tests. It is NOT an LLM: it follows the
 * recruitment flow with keyword intents and fixed templates, but it uses the SAME tools as the Claude
 * agent, so every database effect (profile, stage, interview request, handoff, knowledge refs) is real.
 * The widget and dashboard label this mode clearly.
 */
import type { Lang } from "../lib/lang.js";
import { fold } from "../services/knowledge.js";
import { getCandidate, type Candidate } from "../services/candidates.js";
import type { Message } from "../services/conversations.js";
import { runTool, type ToolEnv } from "./tools.js";
import { vnToday } from "../services/interviews.js";

type L3 = Record<Lang, string>;
const L = (vi: string, zh: string, en: string): L3 => ({ vi, zh, en });

const ASK: Record<string, L3> = {
  work_type: L("Bạn đang nghiêng về công việc toàn thời gian, bán thời gian, hay chưa chắc chắn?", "你比較想做正職、兼職，還是還不確定？", "Are you leaning towards full-time, part-time, or not sure yet?"),
  full_name: L("Mình nên gọi bạn là gì nhỉ?", "請問怎麼稱呼你？", "What should I call you?"),
  age: L("Bạn đã đủ 18 tuổi chưa? (Mình chỉ cần biết để giải thích đúng quy trình.)", "請問你已年滿 18 歲了嗎？（只是為了正確說明流程。）", "Are you 18 or older? (Just so I can explain the right process.)"),
  location: L("Bạn đang sống ở khu vực nào? (Ví dụ: Thuận An, Dĩ An, Thủ Dầu Một, TP.HCM…)", "你目前住在哪個區域？（例如：順安、Dĩ An、土龍木、胡志明市…）", "Which area do you live in? (e.g. Thuận An, Dĩ An, Thủ Dầu Một, HCMC…)"),
  employment_status: L("Hiện tại bạn đang đi học, đi làm, hay đang tìm việc?", "你目前是在學、在職，還是正在找工作？", "Are you currently studying, working, or looking for work?"),
  insurance_experience: L("Bạn đã từng làm bán hàng, tư vấn hay bảo hiểm chưa? Chưa có kinh nghiệm cũng hoàn toàn được nhé.", "你有做過業務、顧問或保險相關工作嗎？沒有經驗也完全沒問題。", "Have you done sales, advisory or insurance work before? No experience is totally fine."),
  interview: L("Bạn có muốn đặt lịch trò chuyện trực tiếp với Allen không? Mình có thể gợi ý vài khung giờ.", "你想預約和 Allen 直接聊聊嗎？我可以提供幾個時段。", "Would you like to book a chat with Allen? I can suggest a few times."),
};

const CATEGORY_WORDS: [string, RegExp][] = [
  ["renewal", /tai tuc|续期|續期|renewal/],
  ["part_time_rewards", /thuong (doi|nhom)|thuong ban thoi gian|thuong tuong ung|兼職獎勵|配套獎勵|兼职奖励|part.?time reward/],
  ["commission", /thu nhap|luong|hoa hong|kiem duoc|bao nhieu tien|收入|薪|佣金|赚|賺|income|salary|commission|earn/],
  ["promotion", /thang tien|len chuc|thang chuc|quan ly|truong nhom|晉升|晋升|主管|升遷|promotion|promoted|manager/],
  ["ranks", /cap bac|chuc danh|职级|職級|rank|level/],
  ["licensing", /thi|chung chi|giay phep|考照|證照|证照|執照|执照|licen[cs]e|exam|certificate/],
  ["training", /dao tao|hoc|khoa hoc|培訓|培训|課程|课程|training|course/],
  ["interview", /quy trinh phong van|面談流程|interview process/],
  ["office", /van phong|dia chi|thuan an|辦公室|办公室|地址|office|address/],
  ["company", /cathay|cong ty|tap doan|國泰|国泰|公司|company/],
  ["part_time", /ban thoi gian|part.?time|兼職|兼职|lam them/],
  ["full_time", /toan thoi gian|full.?time|正職|正职|全職|全职/],
];

const RE = {
  greeting: /^(xin chao|chao|hello|hi|hey|alo|你好|您好|哈囉|嗨)\b/,
  fullTime: /toan thoi gian|full.?time|chinh thuc|正職|正职|全職|全职|lam chinh/,
  partTime: /ban thoi gian|part.?time|lam them|兼職|兼职|thu nhap them|ngoai gio/,
  unsure: /chua chac|chua biet|phan van|不確定|不确定|還不知道|not sure|undecided/,
  interview: /phong van|hen gap|dat lich|gap (anh )?allen|面談|面谈|面試|面试|預約|预约|interview|appointment|book/,
  guarantee: /dam bao|cam ket|chac chan|bao dam|保證|保证|一定會|guarantee|promise/,
  eligibility: /du dieu kien|dieu kien (lam|tham gia|de)|can nhung gi|資格|资格|條件|条件|eligible|requirement/,
  notInterested: /khong quan tam|khong muon nua|thoi khong|不感興趣|不需要|not interested|no thanks/,
  later: /de sau|khi khac|thang sau|lien he sau|以後再說|之後再|later/,
  question: /\?|？|khong\b|nhu the nao|the nao|bao nhieu|la gi|o dau|khi nao|嗎|吗|什麼|什么|如何|多少|怎麼|怎么|how|what|when|where|why/,
};

/** "15/12 10:00", "2026-12-15 09:00", "15/12 lúc 10h", option number after we offered slots. */
export function parseSlot(text: string, offered: { date: string; time: string }[]): { date: string; time: string } | null {
  const f = fold(text);
  const num = f.match(/^(?:so |option |#|第)?\s*([1-9])\s*(?:個|个)?$/);
  if (num && offered[+num[1] - 1]) return offered[+num[1] - 1];
  let date: string | null = null;
  const iso = f.match(/(\d{4})-(\d{2})-(\d{2})/);
  const dm = f.match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?/);
  const zhDate = f.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日號号]/);
  const year = Number(vnToday().slice(0, 4));
  if (iso) date = `${iso[1]}-${iso[2]}-${iso[3]}`;
  else if (dm || zhDate) {
    const [d, m, y] = dm ? [+dm[1], +dm[2], dm[3] ? +dm[3] : 0] : [+zhDate![2], +zhDate![1], 0];
    let yy = y ? (y < 100 ? 2000 + y : y) : year;
    let cand = `${yy}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    if (!y && cand < vnToday()) cand = `${yy + 1}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    date = cand;
  }
  const tm = f.match(/(\d{1,2})\s*(?:[:h]|gio|點|点)\s*(\d{2})?/) ;
  const timeStr = f.replace(/(\d{4})-(\d{2})-(\d{2})/, "").replace(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(\s*[\/\-.]\s*\d{2,4})?/, "");
  const tm2 = timeStr.match(/(\d{1,2})\s*(?:[:h]|gio|點|点)\s*(\d{2})?/) ?? tm;
  if (!date || !tm2) return null;
  let h = +tm2[1];
  if (/chieu|toi|下午|晚上|pm/.test(f) && h < 12) h += 12;
  return { date, time: `${String(h).padStart(2, "0")}:${tm2[2] ?? "00"}` };
}

function cleanName(text: string): string | null {
  let s = text.trim().replace(/^(minh|toi|em|anh|chi)?\s*(ten (la|minh la)?|la)\s+/i, "")
    .replace(/^(tên (mình|tôi|em) là|(mình|tôi|em|anh|chị)\s+tên(\s+là)?|mình là|tôi là|em là|my name is|i am|i'm|我叫|我是|叫我)\s*/i, "")
    .replace(/[.!。！]+$/, "").trim();
  if (!s || /\d/.test(s) || s.length > 60 || s.split(/\s+/).length > 6) return null;
  return s;
}

export interface MockReply { text: string; intent: string }

export async function runMockAgent(env: ToolEnv, history: Message[], userText: string, lang: Lang): Promise<MockReply> {
  const f = fold(userText);
  const c = (await getCandidate(env.ctx.db, env.candidateId)) as Candidate;
  const lastAi = [...history].reverse().find((m) => m.role === "ai");
  const lastIntent = lastAi?.intent ?? "";
  const parts: string[] = [];
  let intent = "chat";
  const isQuestion = RE.question.test(f);

  // 0) A name stated explicitly anywhere ("tên tôi là …", "my name is …", "我叫…") is recorded even out of order.
  const named = userText.match(/(?:tên (?:mình|tôi|em) là|(?:mình|tôi|em) tên(?: là)?|my name is|我叫)\s*([^\d,.;!?\n，。]{2,40})/i);
  const c0 = await getCandidate(env.ctx.db, env.candidateId);
  if (named && c0 && !c0.full_name) {
    const n = cleanName(named[1]);
    if (n) await runTool(env, "update_candidate_profile", { full_name: n });
  }

  // 1) Answer to the question we asked last time.
  const strongIntent = [RE.fullTime, RE.partTime, RE.interview, RE.guarantee, RE.eligibility, RE.notInterested].some((re) => re.test(f));
  if (lastIntent.startsWith("ask:") && !strongIntent && !(isQuestion && !/^(co|khong|yes|no|是|否|有|沒有)\b/.test(f))) {
    const field = lastIntent.slice(4);
    const patch: Record<string, unknown> = {};
    if (field === "full_name") { const n = cleanName(userText); if (n) patch.full_name = n; }
    if (field === "age") {
      const n = f.match(/\b(\d{2})\b/);
      if (n) patch.age_or_eligibility_status = +n[1] >= 18 ? "declared_18_plus" : "declared_under_18";
      else if (/^(co|roi|du|da du|yes|yep|是|有|已|對|对|ok)\b|tren 18|du 18|已滿|已满/.test(f)) patch.age_or_eligibility_status = "declared_18_plus";
      else if (/^(chua|khong|no|未|還沒|还没|沒有)\b/.test(f)) patch.age_or_eligibility_status = "declared_under_18";
      else patch.age_or_eligibility_status = "needs_review";
    }
    if (field === "location") patch.location = userText.slice(0, 120);
    if (field === "employment_status") patch.employment_status = userText.slice(0, 120);
    if (field === "insurance_experience") patch.insurance_experience = userText.slice(0, 200);
    if (Object.keys(patch).length) {
      await runTool(env, "update_candidate_profile", patch);
      if (patch.age_or_eligibility_status === "declared_under_18") {
        parts.push(L(
          "Cảm ơn bạn đã chia sẻ. Theo quy định, đại lý bảo hiểm cần đủ năng lực hành vi dân sự (thường từ 18 tuổi), nên văn phòng sẽ xác nhận với bạn cách tham gia phù hợp. Bạn vẫn có thể hỏi mình bất cứ điều gì nhé.",
          "謝謝你的分享。依規定，保險代理人須具備完全民事行為能力（通常為年滿 18 歲），辦公室會再與你確認合適的參與方式。你仍然可以問我任何問題。",
          "Thanks for sharing. Insurance agents need full civil capacity (normally 18+), so the office will confirm with you how you could take part. You can still ask me anything.")[lang]);
      }
    }
  }

  // 2) Intent handling (one main topic per turn).
  const offered = lastIntent.startsWith("offer_slots:")
    ? lastIntent.slice(12).split("|").map((s) => ({ date: s.slice(0, 10), time: s.slice(11) })) : [];
  const slot = parseSlot(userText, offered);

  if (RE.notInterested.test(f)) {
    await runTool(env, "set_recruitment_stage", { stage: "not_interested", reason: "candidate declined" });
    parts.push(L("Mình hiểu rồi, cảm ơn bạn đã dành thời gian. Nếu sau này bạn muốn tìm hiểu lại, cứ nhắn mình bất cứ lúc nào nhé!", "了解，謝謝你撥空聊聊。之後如果想再了解，隨時都可以傳訊息給我！", "Understood — thank you for your time. If you'd like to talk again later, just message me anytime!")[lang]);
    return { text: parts.join("\n\n"), intent: "not_interested" };
  }
  if (RE.later.test(f) && !isQuestion) {
    await runTool(env, "set_recruitment_stage", { stage: "follow_up_later", reason: "asked to talk later" });
    parts.push(L("Không sao cả! Mình đã ghi chú để Allen liên hệ lại vào thời điểm phù hợp hơn.", "沒問題！我已記錄下來，Allen 會在更適合的時候再與你聯絡。", "No problem! I've noted that Allen should get back to you at a better time.")[lang]);
    return { text: parts.join("\n\n"), intent: "follow_up_later" };
  }

  if (slot) {
    const r = await runTool(env, "request_interview", slot);
    const res = JSON.parse(r.content);
    if (!r.isError) {
      await runTool(env, "update_candidate_profile", { preferred_interview_time: `${slot.date} ${slot.time}`, interest_level: "high" });
      parts.push(L(
        `Mình đã gửi yêu cầu phỏng vấn lúc ${slot.time} ngày ${fmtDate(slot.date, "vi")} đến Allen. Lịch này **chưa được xác nhận** — Allen sẽ xác nhận với bạn sớm. Để Allen liên hệ được, bạn cho mình xin số điện thoại hoặc Zalo nhé (nếu chưa gửi).`,
        `我已將 ${fmtDate(slot.date, "zh")} ${slot.time} 的面談申請送給 Allen。此時段**尚未確認**，Allen 會盡快與你確認。如果還沒留過，請提供電話或 Zalo，方便 Allen 聯絡你。`,
        `I've sent Allen an interview request for ${slot.time} on ${fmtDate(slot.date, "en")}. It is **not confirmed yet** — Allen will confirm with you soon. If you haven't already, please share a phone number or Zalo so Allen can reach you.`)[lang]);
      return { text: parts.join("\n\n"), intent: "interview_requested" };
    }
    if (res.error === "slot_unavailable") {
      const alts = (res.alternatives ?? []).slice(0, 4);
      parts.push(L("Khung giờ đó không còn trống. Bạn chọn giúp mình một trong các khung sau nhé:", "這個時段已無法預約，請從以下時段選擇：", "That time isn't available. Please pick one of these:")[lang] + "\n" + listSlots(alts, lang));
      return { text: parts.join("\n\n"), intent: "offer_slots:" + alts.map((s: any) => `${s.date} ${s.time}`).join("|") };
    }
  }

  if (RE.interview.test(f) && !/quy trinh|process|流程/.test(f)) {
    const r = JSON.parse((await runTool(env, "get_interview_slots", {})).content);
    const slots = (r.slots ?? []).slice(0, 4);
    await runTool(env, "set_recruitment_stage", { stage: "interested", reason: "asked for an interview" });
    if (!slots.length) {
      parts.push(L("Hiện chưa có khung giờ trống trong lịch. Mình đã báo Allen để sắp xếp với bạn trực tiếp.", "目前行事曆沒有空檔，我已通知 Allen 直接與你安排。", "There are no free slots in the calendar right now; I've asked Allen to arrange a time with you directly.")[lang]);
      await runTool(env, "request_human_handoff", { reason: "interview requested but no free slots" });
      return { text: parts.join("\n\n"), intent: "handoff" };
    }
    parts.push(L("Tuyệt quá! Đây là vài khung giờ còn trống (giờ Việt Nam). Bạn trả lời số thứ tự hoặc ngày giờ mong muốn nhé:", "太好了！以下是可預約的時段（越南時間），請回覆編號或想要的日期時間：", "Great! Here are some free times (Vietnam time). Reply with the number or your preferred date and time:")[lang]
      + "\n" + listSlots(slots, lang));
    return { text: parts.join("\n\n"), intent: "offer_slots:" + slots.map((s: any) => `${s.date} ${s.time}`).join("|") };
  }

  let workTypeSet = false;
  if (RE.fullTime.test(f) || RE.partTime.test(f) || (RE.unsure.test(f) && lastIntent === "ask:work_type")) {
    const wt = RE.fullTime.test(f) ? "full_time" : RE.partTime.test(f) ? "part_time" : "undecided";
    if (c.work_type !== wt) { await runTool(env, "update_candidate_profile", { work_type: wt, interest_level: "medium" }); workTypeSet = true; }
    if (!isQuestion || workTypeSet) {
      const kb = await answerFromKb(env, wt === "part_time" ? "công việc bán thời gian linh hoạt" : wt === "full_time" ? "công việc toàn thời gian lộ trình" : "toàn thời gian bán thời gian", wt === "undecided" ? undefined : wt, lang);
      parts.push(
        wt === "undecided"
          ? L("Chưa chắc chắn cũng hoàn toàn bình thường! Mình sẽ giới thiệu cả hai hướng để bạn so sánh.", "還不確定很正常！我會介紹兩種方式讓你比較。", "Not being sure yet is completely normal! I'll explain both so you can compare.")[lang]
          : L(`Mình ghi nhận bạn quan tâm công việc ${wt === "full_time" ? "toàn thời gian" : "bán thời gian"}.`, `了解，你對${wt === "full_time" ? "正職" : "兼職"}工作有興趣。`, `Got it — you're interested in ${wt === "full_time" ? "full-time" : "part-time"} work.`)[lang],
      );
      if (kb) parts.push(kb);
    }
  }

  if (RE.guarantee.test(f)) {
    parts.push(L(
      "Mình nói thẳng nhé: không ai có thể cam kết trước thu nhập hay thăng tiến. Thu nhập phụ thuộc vào kết quả làm việc của bạn và quy định chính thức của công ty từng thời kỳ.",
      "坦白說：沒有人能事先保證收入或晉升。收入取決於你的工作成果及公司當期的正式制度。",
      "To be straight with you: nobody can guarantee income or promotion in advance. Income depends on your own results and the company's official rules at the time.")[lang]);
    intent = "guarantee_question";
  }

  if (RE.eligibility.test(f)) {
    const kb = await answerFromKb(env, userText + " điều kiện đại lý chứng chỉ", "licensing", lang);
    parts.push(L(
      "Mình chỉ có thể kiểm tra sơ bộ thôi nhé. Văn phòng/nhân sự sẽ xác nhận chính thức các điều kiện như độ tuổi và năng lực hành vi dân sự, cư trú/quốc tịch, học vấn, chứng chỉ đại lý bảo hiểm và thủ tục tuyển dụng của công ty.",
      "我只能做初步確認。年齡及民事行為能力、居住與國籍、學歷、保險代理人證書及公司正式任用程序，會由辦公室／人資正式確認。",
      "I can only do a preliminary check. The office/HR will officially confirm requirements such as age and civil capacity, residence/nationality, education, the insurance agent certificate and the company's hiring procedure.")[lang]);
    if (kb) parts.push(kb);
    intent = "eligibility";
  } else if (isQuestion || RE.guarantee.test(f)) {
    const cat = CATEGORY_WORDS.find(([, re]) => re.test(f))?.[0];
    if (cat && !(workTypeSet && (cat === "full_time" || cat === "part_time"))) {
      // Category first; then any approved document (e.g. the FAQ) before admitting a gap.
      // For policy topics (commission, renewal, rewards, ranks, promotion) a general document may mention the
      // topic but never gives the specific figures — answer with what is approved AND hand the specifics to Allen.
      const policyCat = ["commission", "renewal", "part_time_rewards", "ranks", "promotion"].includes(cat);
      const asksSpecific = /bao nhieu|phan tram|ty le|muc|%|多少|幾|几|比例|how much|what rate|percent/.test(f);
      const direct = await answerFromKb(env, userText, cat, lang);
      const kb = direct ?? (policyCat && asksSpecific ? null : await answerFromKb(env, userText, undefined, lang));
      if (kb) {
        parts.push(kb); intent = `answer:${cat}`;
        if (policyCat && !direct) {
          await runTool(env, "report_knowledge_gap", { question: userText.slice(0, 400) });
          parts.push(L("Con số và điều kiện cụ thể mình chưa có tài liệu chính thức đã duyệt, nên Allen sẽ xác nhận trực tiếp với bạn.",
            "具體數字與條件目前沒有已核准的正式資料，會由 Allen 直接向你確認。",
            "I don't have an approved official document with the exact figures and conditions, so Allen will confirm them with you directly.")[lang]);
        }
      } else {
        await runTool(env, "report_knowledge_gap", { question: userText.slice(0, 400) });
        parts.push(L(
          "Câu này mình chưa có tài liệu chính thức đã được duyệt để trả lời chính xác, nên mình không muốn đoán. Mình đã ghi lại câu hỏi để Allen trả lời bạn trực tiếp.",
          "這個問題我目前沒有已核准的正式資料可以準確回答，所以不想用猜的。我已記錄下來，會請 Allen 直接回覆你。",
          "I don't have an approved official document that answers this precisely, so I won't guess. I've noted your question for Allen to answer personally.")[lang]);
        intent = "knowledge_gap";
      }
    } else if (!parts.length) {
      const kb = await answerFromKb(env, userText, undefined, lang);
      if (kb) { parts.push(kb); intent = "answer"; }
    }
  }

  if (!parts.length && RE.greeting.test(f) && !lastAi) {
    parts.push(L("Chào bạn! Rất vui được trò chuyện.", "你好！很高興和你聊聊。", "Hi! Nice to meet you.")[lang]);
  }

  // 3) Pipeline + one next question.
  if (c.recruitment_stage === "new_lead") await runTool(env, "set_recruitment_stage", { stage: "ai_engaged", reason: "first exchange" });
  const fresh = (await getCandidate(env.ctx.db, env.candidateId)) as Candidate;
  const next = nextQuestion(fresh);
  if (next) {
    parts.push(ASK[next][lang]);
    if (intent === "chat" || intent.startsWith("answer") || intent === "guarantee_question" || intent === "eligibility" || intent === "knowledge_gap") intent = `ask:${next}`;
  }
  if (!parts.length) parts.push(L("Mình có thể giúp gì thêm cho bạn không?", "還有什麼我可以幫忙的嗎？", "Is there anything else I can help with?")[lang]);

  await runTool(env, "update_candidate_profile", { ai_summary: summarize(fresh, lang) });
  return { text: parts.join("\n\n"), intent };
}

function nextQuestion(c: Candidate): keyof typeof ASK | null {
  if (c.work_type === "undecided" && c.interest_level === "unknown") return "work_type";
  if (!c.full_name) return "full_name";
  if (c.age_or_eligibility_status === "unknown") return "age";
  if (c.age_or_eligibility_status === "declared_under_18") return null;
  if (!c.employment_status) return "employment_status";
  if (!c.location) return "location";
  if (!c.insurance_experience) return "insurance_experience";
  if (!["interview_scheduled", "interview_completed"].includes(c.recruitment_stage)) return "interview";
  return null;
}

async function answerFromKb(env: ToolEnv, query: string, category: string | undefined, lang: Lang): Promise<string | null> {
  const r = JSON.parse((await runTool(env, "search_knowledge", { query, category: category ?? null })).content);
  if (r.conflicting_topics_withheld?.length) {
    return L("Thông tin về chủ đề này đang được văn phòng cập nhật, mình sẽ để Allen xác nhận chính xác cho bạn.", "此主題的資料正在更新，我會請 Allen 為你確認正確資訊。", "The information on this topic is being updated; I'll have Allen confirm it for you.")[lang];
  }
  const hit = (r.results ?? []).find((x: any) => x.language === lang) ?? r.results?.[0];
  if (!hit) return null;
  const excerpt = hit.text.length > 600 ? hit.text.slice(0, 600).replace(/\s+\S*$/, "") + "…" : hit.text;
  const label = L(`Theo tài liệu «${hit.document}»:`, `根據文件《${hit.document}》：`, `From the document "${hit.document}":`)[lang];
  return `${label}\n${excerpt}`;
}

function listSlots(slots: { date: string; time: string }[], lang: Lang) {
  return slots.map((s, i) => `${i + 1}. ${fmtDate(s.date, lang)} — ${s.time}`).join("\n");
}

function fmtDate(iso: string, lang: Lang) {
  const d = new Date(iso + "T00:00:00Z");
  const wd = (d.getUTCDay() + 6) % 7;
  const names = { vi: ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"], zh: ["週一", "週二", "週三", "週四", "週五", "週六", "週日"], en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] };
  const [, m, day] = iso.split("-");
  return lang === "zh" ? `${+m}月${+day}日（${names.zh[wd]}）` : lang === "en" ? `${names.en[wd]} ${+day}/${+m}` : `${names.vi[wd]}, ${+day}/${+m}`;
}

function summarize(c: Candidate, lang: Lang): string {
  const wt = { full_time: "full-time", part_time: "part-time", undecided: "chưa chọn / undecided" }[c.work_type];
  return [
    `Work type: ${wt}.`,
    c.employment_status ? `Status: ${c.employment_status}.` : "",
    c.location ? `Area: ${c.location}.` : "",
    c.insurance_experience ? `Experience: ${c.insurance_experience}.` : "",
    c.top_concerns?.length ? `Concerns: ${c.top_concerns.join(", ")}.` : "",
    `Language: ${lang}. (Scripted offline assistant summary.)`,
  ].filter(Boolean).join(" ");
}
