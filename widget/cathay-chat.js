/*!
 * Cathay Career Assistant — website chat widget (Cathay Life Thuận An).
 * Self-contained: no dependencies, Shadow DOM (site CSS cannot leak in or out).
 * Embed: <script src="widget/cathay-chat.js" defer></script>
 *        optional data-api="https://api.example.com" when the site is hosted elsewhere.
 * Talks only to /api/public/* — no API key or secret ever reaches the browser.
 */
(function () {
  "use strict";
  if (window.__cathayChat) return;
  window.__cathayChat = true;

  var script = document.currentScript || document.querySelector('script[src*="cathay-chat.js"]');
  var API = ((script && script.getAttribute("data-api")) || "").replace(/\/$/, "") + "/api/public";
  var TOKEN_KEY = "cca-visitor-token";
  var ATTR_KEY = "cca-attribution";
  var POLL_MS = 4000;

  /* ------------------------------------------------------------------ UI text */
  var T = {
    vi: {
      launcher: "Hỏi trợ lý tuyển dụng", title: "Trợ lý tuyển dụng", subtitle: "Cathay Life Thuận An",
      modeAi: "Trợ lý AI", modeMock: "Trợ lý tự động (chế độ thử nghiệm)", modeHuman: "Allen đang trả lời", modeWaiting: "Đang chờ Allen",
      consentTitle: "Trước khi bắt đầu",
      consentBody: "Văn phòng Thuận An lưu nội dung trò chuyện và thông tin bạn cung cấp <b>chỉ để tuyển dụng</b>. Tin nhắn được xử lý bởi dịch vụ AI ở nước ngoài; số điện thoại và email được che trước khi gửi. Bạn có thể tải xuống, rút lại đồng ý hoặc xóa dữ liệu bất cứ lúc nào trong menu ⋯.",
      consentPool: "Đồng ý để văn phòng giữ hồ sơ trong kho ứng viên đến 12 tháng (không bắt buộc).",
      consentBtn: "Đồng ý và bắt đầu", privacy: "Chính sách bảo vệ dữ liệu", decline: "Để sau",
      placeholder: "Nhập tin nhắn…", send: "Gửi", close: "Đóng", menu: "Tùy chọn",
      qFull: "Toàn thời gian", qPart: "Bán thời gian", qUnsure: "Chưa chắc chắn", qBook: "Đặt lịch phỏng vấn",
      mBook: "Đặt lịch phỏng vấn", mHuman: "Nói chuyện với Allen", mData: "Tải dữ liệu của tôi", mWithdraw: "Rút lại đồng ý", mDelete: "Xóa dữ liệu của tôi",
      humanText: "Mình muốn nói chuyện với Allen",
      bookTitle: "Chọn khung giờ (giờ Việt Nam)", bookPhone: "Số điện thoại / Zalo để Allen xác nhận (không bắt buộc nếu đã gửi)", bookSend: "Gửi yêu cầu", bookNote: "Đây là yêu cầu — lịch chỉ chính thức khi Allen xác nhận.", noSlots: "Chưa có khung giờ trống. Hãy nhắn để Allen sắp xếp.",
      confirmWithdraw: "Rút lại đồng ý? Trợ lý AI sẽ dừng xử lý thông tin của bạn.", confirmDelete: "Xóa toàn bộ dữ liệu trò chuyện và hồ sơ của bạn? Không thể hoàn tác.",
      deleted: "Dữ liệu của bạn đã được xóa.", error: "Không gửi được. Vui lòng thử lại.", typing: "Trợ lý đang trả lời…", waitingNote: "Allen sẽ trả lời tại đây.",
      pendingInterview: "Yêu cầu phỏng vấn: {d} {t} — chờ xác nhận", confirmedInterview: "Phỏng vấn đã xác nhận: {d} {t}", you: "Bạn", allen: "Allen", ai: "Trợ lý",
      withdrawn: "Bạn đã rút lại đồng ý. Nhấn để đồng ý lại nếu muốn tiếp tục.", resume: "Đồng ý lại",
    },
    zh: {
      launcher: "詢問招募助理", title: "招募助理", subtitle: "國泰人壽順安辦公室",
      modeAi: "AI 助理", modeMock: "自動助理（測試模式）", modeHuman: "Allen 回覆中", modeWaiting: "等待 Allen",
      consentTitle: "開始之前",
      consentBody: "順安辦公室只會<b>為招募目的</b>保存對話內容與你提供的資料。訊息會由境外的 AI 服務處理；電話與電子郵件在傳送前會被遮蔽。你隨時可以在 ⋯ 選單中下載資料、撤回同意或刪除資料。",
      consentPool: "同意辦公室將我的資料保留在人才庫最多 12 個月（非必要）。",
      consentBtn: "同意並開始", privacy: "個資保護政策", decline: "稍後再說",
      placeholder: "輸入訊息…", send: "送出", close: "關閉", menu: "選項",
      qFull: "正職", qPart: "兼職", qUnsure: "還不確定", qBook: "預約面談",
      mBook: "預約面談", mHuman: "與 Allen 對話", mData: "下載我的資料", mWithdraw: "撤回同意", mDelete: "刪除我的資料",
      humanText: "我想和 Allen 本人聊聊",
      bookTitle: "選擇時段（越南時間）", bookPhone: "電話／Zalo，方便 Allen 確認（若已提供可略過）", bookSend: "送出申請", bookNote: "此為申請——Allen 確認後才算正式預約。", noSlots: "目前沒有空檔，請留言讓 Allen 安排。",
      confirmWithdraw: "確定撤回同意？AI 助理將停止處理你的資料。", confirmDelete: "確定刪除你的全部對話與資料？此動作無法復原。",
      deleted: "你的資料已刪除。", error: "傳送失敗，請再試一次。", typing: "助理回覆中…", waitingNote: "Allen 會在這裡回覆你。",
      pendingInterview: "面談申請：{d} {t}——待確認", confirmedInterview: "面談已確認：{d} {t}", you: "你", allen: "Allen", ai: "助理",
      withdrawn: "你已撤回同意。如要繼續，請重新同意。", resume: "重新同意",
    },
    en: {
      launcher: "Ask our recruitment assistant", title: "Recruitment assistant", subtitle: "Cathay Life Thuận An",
      modeAi: "AI assistant", modeMock: "Automated assistant (test mode)", modeHuman: "Allen is replying", modeWaiting: "Waiting for Allen",
      consentTitle: "Before we start",
      consentBody: "The Thuận An office stores this chat and the details you give <b>only for recruitment</b>. Messages are processed by an AI service outside Vietnam; phone numbers and e-mails are masked first. You can download, withdraw consent or delete your data anytime from the ⋯ menu.",
      consentPool: "Keep my profile in the office's talent pool for up to 12 months (optional).",
      consentBtn: "Agree and start", privacy: "Privacy policy", decline: "Not now",
      placeholder: "Type a message…", send: "Send", close: "Close", menu: "Options",
      qFull: "Full-time", qPart: "Part-time", qUnsure: "Not sure yet", qBook: "Book an interview",
      mBook: "Book an interview", mHuman: "Talk to Allen", mData: "Download my data", mWithdraw: "Withdraw consent", mDelete: "Delete my data",
      humanText: "I'd like to talk to Allen",
      bookTitle: "Pick a time (Vietnam time)", bookPhone: "Phone / Zalo so Allen can confirm (optional if already sent)", bookSend: "Send request", bookNote: "This is a request — it's official only once Allen confirms.", noSlots: "No free slots right now. Send a message and Allen will arrange a time.",
      confirmWithdraw: "Withdraw consent? The AI assistant will stop processing your data.", confirmDelete: "Delete all your chat and profile data? This cannot be undone.",
      deleted: "Your data has been deleted.", error: "Couldn't send. Please try again.", typing: "Assistant is typing…", waitingNote: "Allen will reply here.",
      pendingInterview: "Interview request: {d} {t} — awaiting confirmation", confirmedInterview: "Interview confirmed: {d} {t}", you: "You", allen: "Allen", ai: "Assistant",
      withdrawn: "You withdrew consent. Agree again to continue.", resume: "Agree again",
    },
  };
  function lang() { var l = window.LANG || document.documentElement.lang || "vi"; return l.indexOf("zh") === 0 ? "zh" : l.indexOf("en") === 0 ? "en" : "vi"; }
  function t(k, vars) { var s = (T[lang()] || T.vi)[k] || T.vi[k] || k; if (vars) for (var v in vars) s = s.replace("{" + v + "}", vars[v]); return s; }

  /* ------------------------------------------------------------------ attribution (no cookies, no personal data) */
  function attribution() {
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(ATTR_KEY) || "null"); } catch (e) { /* ignore */ }
    if (saved) return saved;
    var p = new URLSearchParams(location.search);
    var a = {
      source: p.get("source") || p.get("utm_source") || (document.referrer && /facebook|fb\./.test(document.referrer) ? "facebook" : document.referrer && /tiktok/.test(document.referrer) ? "tiktok" : document.referrer && /zalo/.test(document.referrer) ? "zalo" : document.referrer && /threads/.test(document.referrer) ? "threads" : "website"),
      campaign: p.get("campaign") || p.get("utm_campaign") || undefined,
      landing: location.pathname + location.search,
      referrer: document.referrer ? document.referrer.split("?")[0].slice(0, 300) : undefined,
    };
    try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(a)); } catch (e) { /* ignore */ }
    api("/visit", { source: a.source, campaign: a.campaign, path: location.pathname }).catch(function () {});
    return a;
  }

  /* ------------------------------------------------------------------ API */
  var token = null;
  try { token = localStorage.getItem(TOKEN_KEY); } catch (e) { /* private mode */ }
  function api(path, body, method) {
    var opts = { method: method || (body ? "POST" : "GET"), headers: { "Content-Type": "application/json" } };
    if (token) opts.headers["X-Visitor-Token"] = token;
    if (body) opts.body = JSON.stringify(Object.assign({ token: token || undefined }, body));
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || r.status); e.status = r.status; e.body = j; throw e; } return j; });
    });
  }
  function ensureToken() {
    if (token) return Promise.resolve(token);
    return api("/session", {}).then(function (r) { token = r.token; try { localStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignore */ } return token; });
  }

  /* ------------------------------------------------------------------ DOM */
  var host = document.createElement("div");
  host.id = "cathay-chat";
  var root = host.attachShadow({ mode: "open" });
  var css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = (script && script.src ? script.src.replace(/cathay-chat\.js.*$/, "") : "widget/") + "cathay-chat.css";
  root.appendChild(css);
  var wrap = document.createElement("div");
  wrap.className = "cc";
  root.appendChild(wrap);
  document.body.appendChild(host);

  var state = { open: false, consent: "none", mode: "ai", aiMode: "claude", messages: [], interview: null, busy: false, lastAt: null, view: "chat" };
  var pollTimer = null;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>"); }

  function render() {
    wrap.innerHTML = "";
    var launcher = el("button", "launcher" + (state.open ? " is-open" : ""));
    launcher.type = "button";
    launcher.setAttribute("aria-expanded", String(state.open));
    launcher.setAttribute("aria-controls", "cc-panel");
    launcher.innerHTML = state.open
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="sr">' + esc(t("close")) + "</span>"
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg><span class="label">' + esc(t("launcher")) + "</span>";
    launcher.onclick = function () { toggle(!state.open); };
    wrap.appendChild(launcher);
    if (!state.open) return;

    var panel = el("section", "panel" + (state.justOpened ? " enter" : ""));
    state.justOpened = false;
    panel.id = "cc-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", t("title"));
    var head = el("header", "head");
    var modeLabel = state.mode === "human" ? t("modeHuman") : state.mode === "human_requested" ? t("modeWaiting") : state.aiMode === "mock" ? t("modeMock") : t("modeAi");
    head.innerHTML = '<div class="mark" aria-hidden="true">C</div><div class="ttl"><strong>' + esc(t("title")) + "</strong><span>" + esc(t("subtitle")) + '</span><em class="mode mode-' + state.mode + '">' + esc(modeLabel) + "</em></div>";
    if (state.consent !== "none") {
      var mb = el("button", "icon menu-btn", "⋯");
      mb.type = "button"; mb.setAttribute("aria-label", t("menu")); mb.setAttribute("aria-haspopup", "true");
      mb.onclick = function () { state.view = state.view === "menu" ? "chat" : "menu"; render(); };
      head.appendChild(mb);
    }
    var cb = el("button", "icon", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>');
    cb.type = "button"; cb.setAttribute("aria-label", t("close")); cb.onclick = function () { toggle(false); };
    head.appendChild(cb);
    panel.appendChild(head);

    if (state.consent === "none") panel.appendChild(consentView());
    else if (state.view === "menu") panel.appendChild(menuView());
    else if (state.view === "book") panel.appendChild(bookView());
    else panel.appendChild(chatView());
    wrap.appendChild(panel);
  }

  function consentView() {
    var v = el("div", "consent");
    v.innerHTML = "<h3>" + esc(t("consentTitle")) + "</h3><p>" + t("consentBody") + '</p><label class="chk"><input type="checkbox" id="cc-pool"> <span>' + esc(t("consentPool")) + "</span></label>";
    var a = el("a", "link", esc(t("privacy"))); a.href = "privacy.html?lang=" + lang(); a.target = "_blank"; a.rel = "noopener";
    v.appendChild(a);
    var row = el("div", "row");
    var ok = el("button", "btn primary", esc(t("consentBtn"))); ok.type = "button";
    ok.onclick = function () {
      ok.disabled = true;
      var pool = v.querySelector("#cc-pool").checked;
      ensureToken().then(function () { return api("/consent", Object.assign({ lang: lang(), talentPool: pool }, attribution())); })
        .then(function (s) { apply(s); state.view = "chat"; render(); focusInput(); })
        .catch(function () { ok.disabled = false; toast(t("error")); });
    };
    var no = el("button", "btn ghost", esc(t("decline"))); no.type = "button"; no.onclick = function () { toggle(false); };
    row.appendChild(no); row.appendChild(ok);
    v.appendChild(row);
    setTimeout(function () { ok.focus(); }, 30);
    return v;
  }

  function chatView() {
    var v = el("div", "chat");
    var log = el("div", "log"); log.setAttribute("role", "log"); log.setAttribute("aria-live", "polite");
    if (state.interview) {
      var key = state.interview.status === "confirmed" ? "confirmedInterview" : "pendingInterview";
      log.appendChild(el("div", "banner", esc(t(key, { d: state.interview.date, t: state.interview.time }))));
    }
    state.messages.forEach(function (m) {
      var b = el("div", "msg " + m.role);
      var who = m.role === "candidate" ? t("you") : m.role === "manager" ? t("allen") : t("ai");
      b.innerHTML = '<span class="who">' + esc(who) + "</span>" + fmt(m.content);
      log.appendChild(b);
    });
    if (state.busy) log.appendChild(el("div", "msg ai typing", '<span class="dots"><i></i><i></i><i></i></span><span class="sr">' + esc(t("typing")) + "</span>"));
    if (state.mode !== "ai" && state.consent === "granted") log.appendChild(el("div", "note", esc(t("waitingNote"))));
    if (state.consent === "withdrawn") {
      var w = el("div", "note", esc(t("withdrawn")) + " ");
      var r = el("button", "btn small", esc(t("resume"))); r.type = "button";
      r.onclick = function () { api("/consent", Object.assign({ lang: lang(), talentPool: false }, attribution())).then(function (s) { apply(s); render(); }); };
      w.appendChild(r); log.appendChild(w);
    }
    v.appendChild(log);

    var candidateMsgs = state.messages.filter(function (m) { return m.role === "candidate"; }).length;
    if (candidateMsgs === 0 && state.consent === "granted") {
      var q = el("div", "quick");
      [["qFull", t("qFull")], ["qPart", t("qPart")], ["qUnsure", t("qUnsure")]].forEach(function (x) {
        var b = el("button", "chip", esc(x[1])); b.type = "button"; b.onclick = function () { send(x[1]); }; q.appendChild(b);
      });
      var bk = el("button", "chip gold", esc(t("qBook"))); bk.type = "button"; bk.onclick = function () { state.view = "book"; render(); };
      q.appendChild(bk);
      v.appendChild(q);
    }

    var form = el("form", "composer");
    var ta = el("textarea"); ta.rows = 1; ta.maxLength = 2000; ta.placeholder = t("placeholder"); ta.setAttribute("aria-label", t("placeholder"));
    ta.disabled = state.consent !== "granted";
    ta.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    ta.oninput = function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; };
    var sb = el("button", "send", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2-7z"/></svg>');
    sb.type = "submit"; sb.setAttribute("aria-label", t("send")); sb.disabled = ta.disabled;
    form.onsubmit = function (e) { e.preventDefault(); var text = ta.value.trim(); if (text && !state.busy) { ta.value = ""; send(text); } };
    form.appendChild(ta); form.appendChild(sb);
    v.appendChild(form);
    setTimeout(function () { log.scrollTop = log.scrollHeight; }, 0);
    return v;
  }

  function menuView() {
    var v = el("div", "menu");
    var items = [
      ["mBook", function () { state.view = "book"; render(); }],
      ["mHuman", function () { state.view = "chat"; render(); send(t("humanText")); }],
      ["mData", downloadData],
      ["mWithdraw", function () { if (confirm(t("confirmWithdraw"))) api("/withdraw", {}).then(refresh).then(function () { state.view = "chat"; render(); }); }],
      ["mDelete", function () {
        if (!confirm(t("confirmDelete"))) return;
        api("/delete", {}).then(function () {
          try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
          token = null; state.consent = "none"; state.messages = []; state.interview = null; state.view = "chat"; render(); toast(t("deleted"));
        });
      }],
    ];
    if (state.consent !== "granted") items = items.slice(2);
    items.forEach(function (it) {
      var b = el("button", "menu-item" + (it[0] === "mDelete" ? " danger" : ""), esc(t(it[0]))); b.type = "button"; b.onclick = it[1]; v.appendChild(b);
    });
    var back = el("button", "btn ghost", "←"); back.type = "button"; back.setAttribute("aria-label", t("close")); back.onclick = function () { state.view = "chat"; render(); };
    v.appendChild(back);
    return v;
  }

  function bookView() {
    var v = el("div", "book");
    v.appendChild(el("h3", "", esc(t("bookTitle"))));
    var list = el("div", "slots", "<p class='muted'>…</p>");
    v.appendChild(list);
    var phone = el("input"); phone.type = "tel"; phone.placeholder = "09xx xxx xxx"; phone.setAttribute("aria-label", t("bookPhone")); phone.autocomplete = "tel";
    var lbl = el("label", "field", "<span>" + esc(t("bookPhone")) + "</span>"); lbl.appendChild(phone);
    v.appendChild(lbl);
    v.appendChild(el("p", "muted small", esc(t("bookNote"))));
    var row = el("div", "row");
    var back = el("button", "btn ghost", "←"); back.type = "button"; back.onclick = function () { state.view = "chat"; render(); };
    var go = el("button", "btn primary", esc(t("bookSend"))); go.type = "button"; go.disabled = true;
    row.appendChild(back); row.appendChild(go); v.appendChild(row);
    var chosen = null;
    api("/slots").then(function (r) {
      list.innerHTML = "";
      if (!r.slots.length) { list.appendChild(el("p", "muted", esc(t("noSlots")))); return; }
      var byDay = {};
      r.slots.forEach(function (s) { (byDay[s.date] = byDay[s.date] || []).push(s); });
      Object.keys(byDay).slice(0, 7).forEach(function (d) {
        var day = el("div", "day");
        var dt = new Date(d + "T00:00:00");
        day.appendChild(el("div", "dlabel", esc(dt.toLocaleDateString(lang() === "zh" ? "zh-TW" : lang() === "en" ? "en-GB" : "vi-VN", { weekday: "short", day: "numeric", month: "numeric" }))));
        var times = el("div", "times");
        byDay[d].forEach(function (s) {
          var b = el("button", "slot", esc(s.time)); b.type = "button"; b.setAttribute("aria-pressed", "false");
          b.onclick = function () {
            v.querySelectorAll(".slot").forEach(function (x) { x.setAttribute("aria-pressed", "false"); });
            b.setAttribute("aria-pressed", "true"); chosen = s; go.disabled = false;
          };
          times.appendChild(b);
        });
        day.appendChild(times); list.appendChild(day);
      });
    });
    go.onclick = function () {
      if (!chosen) return;
      go.disabled = true;
      api("/interview", { date: chosen.date, time: chosen.time, phone: phone.value.trim() || undefined })
        .then(function (s) { apply(s); state.view = "chat"; render(); })
        .catch(function (e) { go.disabled = false; toast(e.body && e.body.error === "slot_unavailable" ? t("noSlots") : t("error")); });
    };
    return v;
  }

  function downloadData() {
    api("/my-data").then(function (r) {
      var blob = new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "cathay-thuan-an-my-data.json"; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    });
  }

  function toast(msg) {
    var x = el("div", "toast", esc(msg)); x.setAttribute("role", "status"); wrap.appendChild(x);
    setTimeout(function () { x.remove(); }, 3500);
  }
  function focusInput() { setTimeout(function () { var ta = root.querySelector("textarea"); if (ta && !ta.disabled) ta.focus(); }, 30); }

  /* ------------------------------------------------------------------ behaviour */
  function apply(s) {
    if (!s) return;
    if (s.consent) state.consent = s.consent;
    if (s.mode) state.mode = s.mode;
    if (s.aiMode) state.aiMode = s.aiMode;
    if ("interview" in s) state.interview = s.interview;
    if (s.messages) { state.messages = s.messages; var last = s.messages[s.messages.length - 1]; state.lastAt = last ? last.created_at : state.lastAt; }
  }

  function send(text) {
    state.messages.push({ role: "candidate", content: text, created_at: new Date().toISOString() });
    state.busy = true; render();
    api("/message", { text: text }).then(function (r) {
      state.busy = false;
      if (r.deleted) { try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } token = null; state.consent = "none"; state.messages = []; render(); toast(t("deleted")); return; }
      apply(r); render(); focusInput();
    }).catch(function (e) {
      state.busy = false;
      if (e.status === 409) { state.consent = "none"; }
      state.messages.pop(); render(); toast(t("error"));
    });
  }

  function refresh() { if (!token) return Promise.resolve(); return api("/state").then(function (s) { apply(s); render(); }).catch(function () {}); }

  function poll() {
    if (!state.open || !token || state.consent === "none" || state.busy) return;
    api("/messages").then(function (r) {
      var changed = r.mode !== state.mode || r.messages.length !== state.messages.length;
      if (r.consent) state.consent = r.consent;
      state.mode = r.mode;
      if (changed && !state.busy) { state.messages = r.messages; if (state.view === "chat") render(); }
    }).catch(function () {});
  }

  function toggle(open) {
    state.open = open;
    if (open) {
      state.justOpened = true;
      attribution();
      refresh().then(function () { render(); focusInput(); });
      clearInterval(pollTimer); pollTimer = setInterval(poll, POLL_MS);
    } else { clearInterval(pollTimer); state.view = "chat"; }
    render();
    if (!open) { var l = root.querySelector(".launcher"); if (l) l.focus(); }
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && state.open) toggle(false); });
  document.addEventListener("langchange", function () { render(); });
  // Static-only hosting (e.g. GitHub Pages without the API): stay invisible instead of showing a broken chat.
  host.style.display = "none";
  api("/config").then(function (c) {
    state.aiMode = c.aiMode; host.style.display = ""; attribution(); render();
  }).catch(function () { /* API unreachable — the site works exactly as before */ });
  // Allow other buttons on the page (e.g. "Talk to us") to open the assistant: window.CathayChat.open()
  window.CathayChat = { open: function () { toggle(true); }, close: function () { toggle(false); } };
})();
