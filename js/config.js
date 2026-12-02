/* =========================================================
   SITE CONFIG — the only file most updates need.
   Edit values, save, refresh. No build step.
   ========================================================= */
window.SITE_CONFIG = {
  /* Allen's real Zalo link, e.g. "https://zalo.me/0xxxxxxxxx".
     Leave "" until confirmed — the button then shows a clear "updating" state
     instead of a dead link. Never put a guessed number here. */
  ZALO_CONTACT_URL: "",

  /* Path to Allen's Zalo QR image, e.g. "assets/images/zalo-qr.png". "" = no QR shown. */
  ZALO_QR_IMAGE: "assets/images/zalo-qr.png",

  /* Office address shown in the Join section once confirmed. {vi, zh} or "" */
  OFFICE_ADDRESS: "",

  /* Part-time team reward — interactive EXAMPLE calculator (chapter "Thu nhập", part C).
     The defaults reproduce the office's example: 10 partners, 300M VND team pay,
     300M VND matching reward for the new advisor (ratio 1 : 1).
     The calculator always says it is an illustration. Before publishing, confirm with the
     official company programme and fill the four fields below; while a field is empty the
     site lists it as "to be confirmed". */
  PARTTIME_PROGRAM: {
    defaultPartners: 10,
    defaultTeamPayVND: 300000000,
    matchRatio: 1,                      // new-advisor matching reward = team pay × matchRatio (example 300M : 300M)
    period:     { vi: "", zh: "" },     // e.g. "12 tháng đầu"
    conditions: { vi: "", zh: "" },     // official eligibility conditions
    allocation: { vi: "", zh: "" },     // how the reward is split / paid
    cap:        { vi: "", zh: "" }      // upper limit, if any
  }
};
