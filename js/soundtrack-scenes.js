/* =========================================================
   SOUNDTRACK — scene list and track catalogue (edit this file, not the engine).

   A scene is a stretch of the page with one musical mood. The engine works out
   which scene is "active" from the page position (see `where`) and crossfades
   to that scene's track. Small scrolls inside one scene never change the music.

   Scene fields
     id          unique key
     name        {vi, zh} shown in the music panel
     mood        {vi, zh} short description (panel + docs)
     track       key in TRACKS below
     volume      0..1, scene level before the listener's own volume
     fadeIn      seconds (1–3 normal; up to 6 for a big change of mood)
     fadeOut     seconds (2–4 normal; up to 6)
     position    'resume'  = continue where the scene left off when you come back
                 'restart' = start from the top every time
     transition  'crossfade' = both fades at the same time (equal-power)
                 'overlap'   = new scene starts when the old one is 40% faded
                 'sequential'= new scene starts after the old one has faded out
     enabled     false = this stretch of the page stays silent (music fades out)
     where       which part of the page: section ids, and for the pinned origami
                 story (#why) a range of its scroll progress [from, to)

   Track fields
     kind        'generative' = original score synthesised live in the browser by
                                js/soundtrack.js (score = key in its SCORES table)
                 'file'       = an audio file in assets/audio/ (src). If the file
                                can't be loaded the engine falls back to `fallback`
                                (a generative score) so the page never goes silent
                                by accident.
     title, creator, source, license, commercial  — rights record. Every track
                 must have these before it is published. See docs/SOUNDTRACK.md.
   ========================================================= */
window.SOUNDTRACK = {
  /* time a new scene must stay in view before the music follows (fast scrolling
     through several scenes only switches once, to where the reader stops) */
  dwellMs: 700,

  /* how the music starts
     'auto' = start by itself. Browsers only allow sound after the visitor has
              interacted with the page, so if the browser refuses at load the
              music starts on the first click / tap / key press anywhere.
              A visitor who switches the music off is not auto-started again
              during the same browsing session.
     'ask'  = show the first-visit card ("Bật âm thanh / Tắt âm thanh") instead */
  startMode: 'auto',

  scenes: [
    { id: 'opening', track: 'opening', volume: 0.72, fadeIn: 2.5, fadeOut: 3, position: 'resume', transition: 'crossfade', enabled: true,
      name: { vi: 'Mở đầu', zh: '序幕' },
      mood: { vi: 'Huyền bí · thanh lịch · chờ đợi', zh: '神秘・優雅・期待' },
      where: { sections: ['home'] } },
    { id: 'legacy', track: 'legacy', volume: 0.58, fadeIn: 3, fadeOut: 3, position: 'resume', transition: 'crossfade', enabled: true,
      name: { vi: 'Di sản Cathay', zh: '國泰的傳承' },
      mood: { vi: 'Trang trọng · vững vàng · tin cậy', zh: '莊重・穩健・值得信賴' },
      where: { sections: ['legacy', 'women', 'paths', 'rankings', 'vietnam'] } },
    { id: 'family', track: 'family', volume: 1, fadeIn: 4, fadeOut: 3, position: 'restart', transition: 'crossfade', enabled: true,
      name: { vi: 'Câu chuyện gia đình', zh: '家庭的故事' },
      mood: { vi: 'Dịu dàng · cảm xúc · man mác', zh: '溫柔・感性・淡淡的憂傷' },
      where: { sections: ['why'], story: [0, .2] } },
    { id: 'risk', track: 'risk', volume: 0.8, fadeIn: 4, fadeOut: 4, position: 'resume', transition: 'crossfade', enabled: true,
      name: { vi: 'Nhận diện rủi ro', zh: '認識風險' },
      mood: { vi: 'Trầm tĩnh · lý trí · hơi căng', zh: '沉靜・理性・略帶緊張' },
      where: { sections: ['why', 'costs'], story: [.2, .6] } },
    { id: 'origami', track: 'origami', volume: 0.98, fadeIn: 3, fadeOut: 3, position: 'restart', transition: 'crossfade', enabled: true,
      name: { vi: 'Gấp giấy · cùng nhau bảo vệ', zh: '摺紙・共同的保護' },
      mood: { vi: 'Bất ngờ · gợi mở · nhiều khả năng', zh: '驚喜・啟發・充滿可能' },
      where: { sections: ['why'], story: [.6, .8] } },
    { id: 'protection', track: 'protection', volume: 0.66, fadeIn: 3, fadeOut: 4, position: 'restart', transition: 'crossfade', enabled: true,
      name: { vi: 'Sức mạnh của bảo hiểm', zh: '保障的力量' },
      mood: { vi: 'An tâm · ấm áp · hy vọng', zh: '安心・溫暖・希望' },
      where: { sections: ['why'], story: [.8, 1.01] } },
    { id: 'career', track: 'career', volume: 0.82, fadeIn: 3, fadeOut: 3, position: 'resume', transition: 'crossfade', enabled: true,
      name: { vi: 'Cơ hội nghề nghiệp', zh: '職涯機會' },
      mood: { vi: 'Tích cực · tự tin · đầy mong đợi', zh: '積極・自信・充滿期待' },
      where: { sections: ['growth', 'exam', 'career', 'ladder', 'income', 'flex'] } },
    { id: 'team', track: 'team', volume: 0.85, fadeIn: 2.5, fadeOut: 3, position: 'resume', transition: 'crossfade', enabled: true,
      name: { vi: 'Allen và đội ngũ', zh: 'Allen 與團隊' },
      mood: { vi: 'Vui tươi · năng động · thuộc về', zh: '開心・活力・歸屬感' },
      where: { sections: ['allen', 'team'] } },
    { id: 'finale', track: 'finale', volume: 0.64, fadeIn: 3, fadeOut: 3, position: 'restart', transition: 'crossfade', enabled: true,
      name: { vi: 'Chương tiếp theo', zh: '下一個篇章' },
      mood: { vi: 'Ấm áp · hy vọng · khích lệ', zh: '溫暖・希望・鼓舞' },
      where: { sections: ['join'] } }
  ],

  /* All current tracks are original scores written for this site and synthesised
     in the browser: no recordings, samples or third-party music are used. */
  TRACKS: {
    opening:    { kind: 'generative', score: 'opening',    title: 'Thuận An — Overture',      bpm: 60,  key: 'D' },
    legacy:     { kind: 'generative', score: 'legacy',     title: 'Sixty Years of Trust',     bpm: 72,  key: 'D' },
    family:     { kind: 'generative', score: 'family',     title: 'A Quiet Home',             bpm: 66,  key: 'G / Bm' },
    risk:       { kind: 'generative', score: 'risk',       title: 'What If',                  bpm: 80,  key: 'Bm' },
    origami:    { kind: 'generative', score: 'origami',    title: 'Paper Into Shelter',       bpm: 92,  key: 'G lydian' },
    protection: { kind: 'generative', score: 'protection', title: 'Coming Home',              bpm: 70,  key: 'D' },
    career:     { kind: 'generative', score: 'career',     title: 'Two Roads',                bpm: 100, key: 'D' },
    team:       { kind: 'generative', score: 'team',       title: 'Not Just Colleagues',      bpm: 112, key: 'D' },
    finale:     { kind: 'generative', score: 'finale',     title: 'The Next Chapter',         bpm: 68,  key: 'D' }
    /* Example of a licensed recording (add the file, then point a scene's `track` at it):
    familyPiano: { kind: 'file', src: 'assets/audio/family-piano.m4a', fallback: 'family',
                   title: '…', creator: '…', source: 'https://…', license: '…', commercial: true,
                   loopStart: 0, loopEnd: null }   // seconds; null = whole file */
  },

  /* rights record shared by every generative track */
  GENERATIVE_RIGHTS: {
    creator: 'Original composition for the Cathay Life Thuận An office website',
    source: 'Synthesised live in the browser by js/soundtrack.js (no recordings or samples)',
    license: 'Original work made for this site; no third-party material',
    commercial: true
  }
};
