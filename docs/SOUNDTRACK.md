# Cinematic soundtrack

Every chapter of the site has its own music. The music changes with the story as the visitor scrolls. It is silent until the visitor chooses to turn it on, and it can be switched off at any time.

| File | What it is |
|---|---|
| `js/soundtrack-scenes.js` | **The file to edit.** The scene list (page area, mood, volume, fades, transition) and the rights record for every track. |
| `js/soundtrack.js` | The engine: instruments, the nine scores, crossfades, scene detection, controls. |
| `css/soundtrack.css` | The music control and the first-visit card. |
| `tools/soundtrack-test.js` | The automated test (36 checks). |

## 1. Scene list

The site's real chapters decide the scenes. The brief's scenes A–H map onto them, with one addition, *Legacy*, because the long brand chapter (timeline, women, rankings, map) needed its own mood. The brief's "Origami transformation" is the moment in the origami story where the families' gold pieces fly together into an umbrella (story scene 4).

| # | Scene id | Name (vi / zh) | Page area | Mood | Brief |
|---|---|---|---|---|---|
| 1 | `opening` | Mở đầu / 序幕 | Hero | Mysterious, elegant, expectant | A |
| 2 | `legacy` | Di sản Cathay / 國泰的傳承 | 01 Legacy, Women, Three paths, Rankings, 02 Vietnam map | Dignified, steady, trustworthy | (added) |
| 3 | `family` | Câu chuyện gia đình / 家庭的故事 | 03 Origami story, scene 1 "An ordinary family" (story progress 0–20 %) | Tender, emotional, slightly sad | B |
| 4 | `risk` | Nhận diện rủi ro / 認識風險 | Story scenes 2–3 "Sudden risk", "The family's burden" (20–60 %), plus the Costs / simulator / protection gap chapter | Calm, rational, mild tension | C |
| 5 | `origami` | Gấp giấy · cùng nhau bảo vệ / 摺紙・共同的保護 | Story scene 4 "Protecting together": gold pieces fold into an umbrella (60–80 %) | Surprise, inspiration, possibility | E |
| 6 | `protection` | Sức mạnh của bảo hiểm / 保障的力量 | Story scene 5 "The power of insurance" and closing lines (80–100 %) | Reassuring, warm, hopeful | D |
| 7 | `career` | Cơ hội nghề nghiệp / 職涯機會 | Training, Licence exam, Career paths, Ladders, Income, Full-time / part-time | Positive, confident, expectant | G |
| 8 | `team` | Allen và đội ngũ / Allen 與團隊 | About Allen, Team stories | Happy, lively, belonging | F |
| 9 | `finale` | Chương tiếp theo / 下一個篇章 | Join (Zalo) | Warm, hopeful, encouraging | H |

On the page, the career chapters come before the team chapters, so the music runs G before F.

The *risk* music deliberately avoids anything frightening. It is a quiet piano ostinato over a held low note, with a soft pulse that never gets louder. The *family* music is gentle rather than tragic. No scene uses sound effects such as heartbeats, sirens or sobbing.

## 2. Settings per scene and how each score is written

All nine tracks are **original compositions** written for this site. They are played live by small Web Audio synthesisers (felt piano, strings, bass, soft percussion, bells, a plucked "acoustic guitar"). No recording, sample or third-party music is used. The same scene always plays the same music.

| Scene | Volume | Fade in / out | Position on return | Tempo · key | Instruments and shape |
|---|---|---|---|---|---|
| opening | 0.72 | 2.5 s / 3 s | resume | 60 · D | Slow string pads (D–Bm–G–Asus); scattered high piano notes from the D pentatonic, with a long reverb; a high string layer from bar 3 |
| legacy | 0.58 | 3 / 3 | resume | 72 · D | Broken-chord piano in eighths, string pad, bass; a long-note string melody from the second pass |
| family | 1.00 | 4 / 3 | restart | 66 · G / Bm | Simple 8-bar piano melody over a soft left hand, strings and bass. Second pass an octave higher; every third pass the melody rests |
| risk | 0.80 | 4 / 4 | resume | 80 · Bm | Minimal piano ostinato on a held B; dark pads; a soft low pulse on each beat from bar 3; a rare glassy bell |
| origami | 0.98 | 3 / 3 | restart | 92 · G lydian | Sparkling FM-bell arpeggios with a stereo echo, airy pads, an eighth-note bass pulse; soft kick, shaker and tick from bar 3 |
| protection | 0.66 | 3 / 4 | restart | 70 · D | Rising piano arpeggios. The strings open up and grow louder over 24 bars; a cello line and a hopeful piano melody arrive on the second pass |
| career | 0.82 | 3 / 3 | resume | 100 · D | I–V–vi–IV with eighth-note piano chords, strings and bass; drums from the second pass; piano hook from the third |
| team | 0.85 | 2.5 / 3 | resume | 112 · D | Strummed acoustic guitar (down/up pattern), kick, claps, shaker, bouncing bass; glockenspiel melody every other pass |
| finale | 0.64 | 3 / 3 | restart | 68 · D | A 24-bar arc: 8 bars of piano and strings, 8 bars building (an octave up, high strings, soft timpani), then 8 bars resolving gently on D, before it starts again |

- Every scene's transition is `crossfade`.
- All scenes were balanced to the same loudness, −25 dB RMS ±1 dB, so a change of scene never jumps in volume.
- **Volume** is the scene's own level. The visitor's volume slider sits on top of it, with a perceptual curve and a default of 70 %.
- **Position.** `resume` continues where the scene left off when the visitor scrolls back. `restart` begins the piece again; it is used for the story scenes, which have a beginning.

## 3. Tracks and rights

| Track | Title | Creator | Source | License | Commercial use |
|---|---|---|---|---|---|
| opening | Thuận An — Overture | Original composition for this site | Synthesised live by `js/soundtrack.js` | Original work, no third-party material | Yes |
| legacy | Sixty Years of Trust | 〃 | 〃 | 〃 | Yes |
| family | A Quiet Home | 〃 | 〃 | 〃 | Yes |
| risk | What If | 〃 | 〃 | 〃 | Yes |
| origami | Paper Into Shelter | 〃 | 〃 | 〃 | Yes |
| protection | Coming Home | 〃 | 〃 | 〃 | Yes |
| career | Two Roads | 〃 | 〃 | 〃 | Yes |
| team | Not Just Colleagues | 〃 | 〃 | 〃 | Yes |
| finale | The Next Chapter | 〃 | 〃 | 〃 | Yes |

- The melodies are new.
- The chord progressions are common ones (for example I–V–vi–IV), which are not protected by copyright.
- No melody, recording or sound was taken from a film, game or song.
- The same record is shown to visitors in the music panel under **Bản nhạc & bản quyền / 曲目與授權**.

**About the sound.** These are synthesised instruments, not a recorded orchestra. They give the right mood with very little to download (about 60 KB of code, ~20 KB compressed, and no audio files), but they will not sound like a studio recording. If the office later buys licensed recordings, they slot in scene by scene (see §6); the system is built for that.

## 4. Controls

**First visit.** A card appears about a second after the page loads:

| | Vietnamese | Chinese |
|---|---|---|
| Title | **Bắt đầu trải nghiệm** | **開啟沉浸式體驗** |
| Turn music on | **Bật âm thanh** | **開啟音樂** |
| Browse muted | **Tắt âm thanh** | **靜音瀏覽** |

The card behaves like this:
- It does not block the page.
- Esc counts as "muted".
- If the visitor scrolls past the hero without choosing, the card goes away and the page stays silent.

**Music control (bottom-right).** A small round button with a sound-wave icon. The wave moves only while music plays; with reduced motion it stays still. On desktop the button also shows the current scene name. It opens a panel with:
- the current scene name and mood;
- the status: playing / muted / loading / built-in fallback / not supported / no music in this part;
- **Bật nhạc – Tắt nhạc / 開啟音樂 – 關閉音樂**;
- a volume slider;
- the track and rights list.

On the full site with the chat assistant running, the button sits above the chat button.

**Remembering the choice.** The choice (on/off) and the volume are kept in `sessionStorage` for this browsing session only: nothing is stored on the server and nothing tracks the visitor. After a reload, a visitor who had chosen music sees "press Bật nhạc to continue". The music does not restart by itself, because browsers require a click.

**Languages.** All labels follow the site language switch, and switching does not interrupt the music.

## 5. How it works

### Browser autoplay rules
- The `AudioContext` is created inside the click on "Bật âm thanh". Before that there is no audio object at all, which the test checks.
- On iPhone, the engine asks Safari to treat the music as media playback (`navigator.audioSession.type = 'playback'`). Older iOS versions play Web Audio only when the ring/silent switch is on ring.

### Choosing the scene
- The engine reads which chapter crosses the middle of the screen. Inside the pinned origami story, it uses the story's scroll progress (the same 0–1 value the origami animation uses).
- Detection uses only element positions, so it works during the pinned story, after resizes and after a language switch.
- **A new scene must stay in view for 0.7 s** (`dwellMs`) before the music follows. Fast scrolling through several chapters causes one change, to where the reader stops.

**Note on GSAP / ScrollTrigger.** The site does not use GSAP. It has its own native-scroll motion system (`js/motion.js`), which never hijacks scrolling. The soundtrack reads page positions in the same way and does not add GSAP. ScrollTrigger-style needs (pins, refresh and resize) are covered by the position-based detection above.

### Transitions
- **Fade shape.** Fades use an equal-power curve (sine/cosine) on each scene's gain. The fade times come from the scene list: the leaving scene uses its `fadeOut`, the arriving scene its `fadeIn`.
- **Reversal.** If the visitor turns back mid-fade, the fade reverses from its current level. The music never jumps and never restarts.
- **At most two scenes sound at once**: the one leaving and the one arriving. If changes come faster than the fades, older tails are shortened to 0.6 s and the new scene waits for them.
- **No pops.** Every note starts and ends on a short ramp from zero. A limiter on the master output prevents clipping.
- **No loop seams.** The generated scores never loop; they continue bar by bar. Audio files loop sample-accurately (`AudioBufferSourceNode.loop`, with optional `loopStart`/`loopEnd`).

### Performance
- About 60 KB of code (~20 KB compressed) and no audio downloads.
- Notes are scheduled 1.6 s ahead by a 250 ms timer, so the animation frame loop is never involved.
- Only the playing scenes are computed.
- On low-memory devices, devices with 2 cores, or with Data Saver on, a lighter mode uses fewer voices and a simple echo instead of the convolution reverb.
- When the tab is hidden, the music fades out and the audio is suspended. It resumes when the tab returns.

### Failures
- **Unsupported browser.** In a browser without Web Audio, the control says "not supported" and the site works normally.
- **Missing audio file.** If a recorded track fails to load (offline, or a missing file), the scene falls back to its built-in score and the panel says so.
- **Score error.** An error inside a score stops that scene only.

### Accessibility
- Music never plays without a click.
- It can be switched off permanently for the session.
- The control and panel work by keyboard: Tab to the button, Enter opens the panel, Esc closes it and returns focus.
- The status line is announced politely to screen readers.
- Reduced motion stops the icon animation.
- Everything on the page works the same with the music off.

## 6. Changing the music

### Replace one scene's music with a licensed recording
1. **Check the licence.** It must allow use on a commercial website, by the office, without time limits. Keep the licence PDF or receipt.
2. **Prepare the file.** Export a seamless loop of 60–120 s. AAC (`.m4a`) at 96–128 kbps works in every browser, including Safari; `.mp3` also works.

   Keep it under about 2 MB: it is decoded into memory, and the engine keeps at most three decoded files.
3. **Put the file in `assets/audio/`.**
4. **Add the track** to `TRACKS` in `js/soundtrack-scenes.js`:
   ```js
   familyPiano: { kind: 'file', src: 'assets/audio/family-piano.m4a', fallback: 'family',
                  title: 'Name of the piece', creator: 'Composer / label', source: 'https://where-it-was-bought',
                  license: 'Licence name / number', commercial: true,
                  loopStart: 0, loopEnd: null },   // seconds; null = the whole file
   ```
5. **Point the scene at it**: `{ id: 'family', track: 'familyPiano', … }`.
6. **Test it.** Run `node tools/soundtrack-test.js`, then listen through the scene transitions in a browser.

`fallback` names the built-in score to use if the file can't be loaded.

### Add a scene or change where a scene applies
- **Add a scene.** Add an entry to `scenes`, in page order. Set `sections` to the `id`s of the `<section data-section>` elements it covers. For a range of the origami story, also give `story: [from, to]` (0–1).
- **Silence an area.** Set `enabled: false` on its scene; the music fades out there.
- **Adjust feel.** Change `fadeIn`, `fadeOut` and `volume`. For a large change of mood, use 4–6 s fades.
- **Change the transition style.**
  - `overlap`: the new scene starts when the old one is 40 % faded.
  - `sequential`: the new scene starts after the old one has faded out.
- **New built-in score.** Add a score to `SCORES` in `js/soundtrack.js`, using the existing ones as a template, and a track entry with `kind: 'generative'`.
- **Retest.** Run the test again and check that the loudness check still passes; it flags a scene more than 3 dB louder or quieter than the others.

## 7. Test report (2026-12-05)

`node tools/soundtrack-test.js`, run in Chromium with the browser's normal autoplay rule (`--autoplay-policy=user-gesture-required`). Result: **36 / 36 passed**.

### Offline render (exact audio, 24 s per scene)

| Scene | Peak | Loudness (RMS) | Largest sample jump |
|---|---|---|---|
| opening | 0.169 | −25.1 dB | 0.004 |
| legacy | 0.157 | −24.7 dB | 0.001 |
| family | 0.210 | −25.2 dB | 0.002 |
| risk | 0.173 | −24.9 dB | 0.001 |
| origami | 0.257 | −25.2 dB | 0.083 |
| protection | 0.154 | −24.9 dB | 0.001 |
| career | 0.292 | −26.0 dB | 0.070 |
| team | 0.336 | −25.5 dB | 0.045 |
| finale | 0.163 | −25.1 dB | 0.003 |

- **Peaks.** No clipping (all peaks < 0.34, limit 0.9) at the default volume.
- **Clicks.** The larger sample jumps in origami, career and team are the normal texture of the shaker and claps; the click threshold is 0.15.
- **Stress render.** 11 changes in 15 s, including reversals, a switch to silence and three changes within 0.9 s. Result: no clicks, no clipping, and never more than 2 scenes sounding.

**A bug found and fixed by this test.** A new Web Audio gain starts at 1. A note's envelope "0 at time t" could take effect one sample after the sound began, so that single sample played at full level. This made an audible tick on some shaker hits (a sample jump of 0.81). Every envelope gain now starts at 0. The worst jump fell to 0.08, which is normal texture.

### Live page (real scrolling)

| # | Scenario | Result |
|---|---|---|
| 1 | First visit: card shown in Vietnamese; **no audio object and no sound** before a click | ✅ |
| 2 | "Bật âm thanh" → audio running, opening scene fading in; choice saved for the session | ✅ |
| 3 | Sad → protection: scrolling through the story plays family → risk → origami → protection in order. Never more than 2 sounding; the largest gain change in any 100 ms is 0.17 (smooth). | ✅ |
| 4 | Protection → team | ✅ |
| 5 | Fast scroll from top to bottom (about 1 s through all 9 scenes): **exactly one change**, straight to the finale | ✅ |
| 6 | Scroll back up: team returns and **resumes** mid-piece (not from the start) | ✅ |
| 7 | Music off in the panel: silent within 1 s; audio suspended; later scenes stay silent; "off" remembered; no card and no sound after a reload | ✅ |
| 8 | Mobile (Pixel 7): scrolling never starts audio; a tap does; 44 px control | ✅ |
| 9 | Offline / missing file: falls back to the built-in score with a status message; a real file decodes, loops and fades like the built-in scores | ✅ |
| 10 | Language switch: music continues, no scene change, panel in Chinese | ✅ |
| 11 | Window resize: no spurious change | ✅ |
| 12 | In and out of the same scene: quick flicks (shorter than 0.7 s) are ignored; slow ones are followed in order; never more than 2 sounding; no duplicates | ✅ |
| — | Keyboard (Enter / Esc / focus return); reduced motion (still icon); no Web Audio (control says "not supported"); no page errors | ✅ |

### Not covered by the automated test
- **Listening quality.** The tests measure levels, clicks and timing, not taste. Listen to the preview and the live site.
- **Real iPhone / Safari.** Playwright's WebKit is not installed in the build environment, so the mobile checks used Chromium. Please try an iPhone, including with the silent switch on.
- **Low-end Android performance.** This was not measured on a real device.
