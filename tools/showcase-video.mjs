// LearnLink showcase video: a ~1 minute promo of the real system (student, faculty, admin) with an animated intro,
// section cards, camera zooms, titles, an outro and background music, rendered to a 1080p MP4.
//
//   node tools/showcase-video.mjs student@bisu.edu.ph:PASS faculty@bisu.edu.ph:PASS admin@bisu.edu.ph:PASS
//
// Needs: the server (npm start), Laragon, Ollama with the model loaded (node tools/preflight.js), Chrome or Edge, and
// ffmpeg on the PATH. Internet only the first time (the music is downloaded once to logs/showcase/music.mp3) and for
// the Nunito font, which the app loads anyway.
// How it works: tools/showcase-stage.html is served at /__showcase (same origin as the app) and holds the real app in a
// browser window. The script drives the app and calls the stage's SV.* functions (zoom, titles, cards), recording the
// screen as frames on a "video clock". Animations run at half speed while recording (twice the frames, smooth motion)
// and the clock makes up for it. The AI's answer is real; the wait for it is squeezed into a few seconds.
// Output: logs/showcase/learnlink-showcase.mp4 (frames in logs/showcase/frames/ until the next run).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "http://127.0.0.1:3000";
const W = 1920, H = 1080, FPS = 30;
const RATE = 0.5;                           // animation speed while recording (0.5 = half speed, twice the frames)
const QUESTION = "What is the CIA triad?", COURSE = "Information Assurance", FAC_COURSE = process.env.SHOWCASE_FAC_COURSE || "IT 313CCIS";   // the faculty sidebar item: course name + college
const MUSIC_URL = "https://assets.mixkit.co/music/33/33.mp3";   // "Motivating Mornings", Ahjay Stelino (Mixkit free license)
const MUSIC_START = 6.1;                    // seconds into the track: its beat drops 6 s later, on the first section card
const OUT = path.join(ROOT, "logs", "showcase"), FRAMES = path.join(OUT, "frames"), MUSIC = path.join(OUT, "music.mp3");
const STAGE = fs.readFileSync(path.join(ROOT, "tools", "showcase-stage.html"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const acc = process.argv.slice(2).map((a) => { const i = a.indexOf(":"); return { email: a.slice(0, i), pw: a.slice(i + 1) }; });
if (acc.length !== 3 || acc.some((a) => !a.email || !a.pw)) {
  console.error("Usage: node tools/showcase-video.mjs student@bisu.edu.ph:PASS faculty@bisu.edu.ph:PASS admin@bisu.edu.ph:PASS");
  process.exit(1);
}
const [STUDENT, FACULTY, ADMIN] = acc;

/* ---------- browser ---------- */
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((b) => fs.existsSync(b));
if (!BROWSER) { console.error("No Chrome or Edge found."); process.exit(1); }
fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
const PROFILE = path.join(OUT, ".profile-" + process.pid);
const DPORT = 9400 + Math.floor(Math.random() * 400);
const browser = spawn(BROWSER, ["--headless=new", `--remote-debugging-port=${DPORT}`, `--user-data-dir=${PROFILE}`, "--no-first-run",
  "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
let ws, seq = 0;
const pending = {};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending[id] = { res, rej }; ws.send(JSON.stringify({ id, method, params })); });

/* ---------- the video clock ----------
   vt = time in the finished video (ms). While recording it runs at RATE * ff of real time (ff > 1 fast-forwards).
   Paused = nothing is recorded and the clock stands still (a hidden cut). */
const frames = [];
let vclock = 0, lastReal = Date.now(), ff = 1, recording = false, realStart = 0;
function tick() { const now = Date.now(); if (recording) vclock += (now - lastReal) * RATE * ff; lastReal = now; }
const fast = (f) => { tick(); ff = f; };
function onFrame(p) {
  if (p.sessionId) send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
  tick();
  if (!recording) return;
  const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(FRAMES, file), Buffer.from(p.data, "base64"));
  frames.push({ file, vt: vclock });
}
async function rec(on) {
  tick(); recording = on;
  if (on) { const img = await send("Page.captureScreenshot", { format: "jpeg", quality: 92 }); onFrame({ data: img.data }); }
}
const hold = (ms) => sleep(ms / (RATE * ff));                      // wait this long in video time
async function until(t) { tick(); if (vclock < t) await hold(t - vclock); }
// Squeeze (or stretch) everything recorded since `mark` into `ms` of video.
// Runs a scene and, if it took longer than ms of video, speeds it up evenly to fit.
async function scene(ms, fn) { tick(); const mark = vclock; await fn(); fit(mark, ms); }
function fit(mark, ms) {
  tick();
  const len = vclock - mark;
  if (len <= ms) return;
  for (const f of frames) if (f.vt > mark) f.vt = mark + (f.vt - mark) * ms / len;
  vclock = mark + ms;
}

/* ---------- page helpers ---------- */
// Runs JS in the app: the stage's #app frame (login.html), or the student/faculty/admin app inside its #fr once open.
// Helpers there: q(css), find(text, css), vis(el), box(el) = its rectangle in app coordinates.
const ev = async (js) => {
  const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async function(){
    var A=document.getElementById('app').contentWindow,L=A.document,F=L.getElementById('fr'),sh=F&&F.classList.contains('show'),W=sh?F.contentWindow:A,d=W.document;
    var o=sh?F.getBoundingClientRect():{left:0,top:0};
    function q(s){return d.querySelector(s)}
    function vis(x){var r=x.getBoundingClientRect();return r.width>0&&r.height>0}
    function find(t,sel){return [].slice.call(d.querySelectorAll(sel||'button,a,.it,.mod,.card,[onclick]')).filter(function(x){return vis(x)&&(x.getAttribute('data-t')||x.textContent.trim())===t})[0]}
    function box(e){var r=e.getBoundingClientRect();return {x:o.left+r.left,y:o.top+r.top,w:r.width,h:r.height}}
    ${js}})()` });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]);
  return r.result.value;
};
const sv = (fn, ...args) => send("Runtime.evaluate", { expression: `SV.${fn}(${args.map((a) => JSON.stringify(a ?? null)).join(",")})` });
const lower = (k, t, s) => sv("lower", k, t, s);

// Finds an element (by text, or by css with by:"css") and returns its rectangle in app coordinates.
async function locate(target, { by = "text", sel } = {}) {
  return ev(`var e=${by === "css" ? `[].slice.call(d.querySelectorAll(${JSON.stringify(target)})).filter(vis)[0]` : `find(${JSON.stringify(target)}${sel ? "," + JSON.stringify(sel) : ""})`};
    if(!e)throw new Error(${JSON.stringify("not found: " + target)});e.scrollIntoView({block:'nearest'});window.__svT=e;return box(e)`);
}
// Glides the cursor to an element, clicks it (ripple), waits `pause` ms of video.
async function click(target, opt = {}) {
  const r = await locate(target, opt);
  await sv("cursor", r.x + Math.min(r.w / 2, 70), r.y + r.h / 2);
  await hold(opt.move ?? 600);
  await sv("click");
  await ev("window.__svT.click()");
  await hold(opt.pause ?? 300);
  return r;
}
async function type(css, text, perChar = 50) {
  await click(css, { by: "css", pause: 80, move: 650 });
  for (let i = 1; i <= text.length; i++) {
    await ev(`var e=q(${JSON.stringify(css)});e.value=${JSON.stringify(text.slice(0, i))};e.dispatchEvent(new Event('input',{bubbles:true}))`);
    await hold(perChar);
  }
}
async function waitFor(js, timeout = 120000) {
  const t = Date.now();
  while (Date.now() - t < timeout) { if (await ev(`return !!(${js})`).catch(() => false)) return; await sleep(200); }
  throw new Error("timed out waiting for: " + js);
}
const appReady = "L.readyState==='complete'&&(sh?!!q('#app,#root,#askInput'):!!L.getElementById('em'))";
// Loads the login page in the stage's window and logs in (typed = shown on screen, like a person).
async function login(a, typed) {
  await send("Network.clearBrowserCookies");
  const stamp = "s" + Date.now();
  await send("Runtime.evaluate", { expression: "localStorage.setItem('ll_tour_v1','1');document.getElementById('app').src='/login.html?" + stamp + "'" });
  await waitFor(`A.location.search.indexOf("${stamp}")>=0&&L.readyState==='complete'&&L.getElementById('em')`, 20000);
  await sleep(600);
  if (typed) {
    fast(1.6);
    await type("#em", a.email, 28);
    await type("#pw", a.pw, 40);
    await click("Log in", { sel: "button", pause: 0, move: 500 });
    fast(1);
  } else await ev(`q('#em').value=${JSON.stringify(a.email)};q('#pw').value=${JSON.stringify(a.pw)};A.go()`);
  await waitFor("sh&&d.readyState==='complete'&&(q('#askInput')||q('#app .card')||q('.card'))", 25000);
  await sleep(1200);
}
// Moves on to the next section at time t (or the next 2 s bar after it, if the scene ran long), keeping the cuts on the beat.
async function sectionAt(t, n, k, h, p, switchTo) {
  tick();
  if (vclock > t) t = Math.ceil(vclock / 2000) * 2000;
  await until(t);
  await lower(null);
  await sv("section", n, k, h, p);
  await hold(1300);
  await sv("cursorHide"); await sv("spot", null); await sv("zoom", 0, 0, 1, 10);
  if (switchTo) { await rec(false); await login(switchTo.acc, false); await sv("role", switchTo.role); await rec(true); }
  await hold(300);
  await sv("sectionOut");
  await hold(500);
  return t + 2000;
}

/* ---------- the video ---------- */
async function main() {
  let wsUrl;
  for (let i = 0; i < 80 && !wsUrl; i++) {
    try { wsUrl = (await (await fetch(`http://127.0.0.1:${DPORT}/json/list`)).json()).find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch {}
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) throw new Error("the browser did not start");
  ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending[m.id]) { m.error ? pending[m.id].rej(new Error(m.error.message)) : pending[m.id].res(m.result); delete pending[m.id]; return; }
    if (m.method === "Page.screencastFrame") onFrame(m.params);
    if (m.method === "Fetch.requestPaused") {
      const { requestId } = m.params;
      send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "Content-Type", value: "text/html; charset=utf-8" }],
        body: Buffer.from(STAGE).toString("base64") });
    }
  };
  await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Animation.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "*/__showcase*" }] });
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await send("Page.navigate", { url: BASE + "/__showcase" });
  await sleep(2500);
  await send("Network.clearBrowserCookies");
  await send("Runtime.evaluate", { expression: "localStorage.setItem('ll_tour_v1','1');document.getElementById('app').src='/login.html'" });
  await sleep(500);
  await waitFor("L.getElementById('em')&&L.readyState==='complete'", 20000);
  await sv("role", "student");
  await sleep(1000);
  await send("Animation.setPlaybackRate", { playbackRate: RATE });
  await send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
  realStart = Date.now();
  await rec(true);

  /* ===== 0-6 s: intro (the quiet start of the music) ===== */
  await until(400); await sv("intro", 0);
  await until(900); await sv("intro", 1);
  await until(1400); await sv("intro", 2);
  await until(2500); await sv("intro", 3);
  await until(2800); await sv("intro", 4);
  await until(5400); await sv("intro", 5);

  /* ===== 6 s: the beat drops - students ===== */
  await until(6000);
  await sv("section", "01", "For students", "Ask. Understand. Review.", "Answers from their own teachers’ modules");
  await hold(900);
  await sv("win", true);
  await until(7500);
  await sv("sectionOut");
  await until(8000);

  await lower("Student", "Sign in with a BISU email", "One login for students, teachers and admins");
  await scene(3000, () => login(STUDENT, true));

  await sv("zoom", 640, 420, 1.55, 1000);
  await lower("Student", "Ask in your own words", "English, Filipino or Taglish");
  await hold(500);
  await type("#askInput", QUESTION, 55);
  await hold(250);
  await click("[aria-label=Send]", { by: "css", pause: 0, move: 450 });
  await sv("zoom", 0, 0, 1, 900);
  await sv("cursorHide");
  await lower("Student", "Answers from the teachers’ modules", "Written by a local AI on the campus server");
  await sv("badge", true, "Local AI on the campus server", "No internet needed for answers");
  await hold(900);
  tick(); const mark = vclock;
  await waitFor("q('[aria-label=\"Not helpful\"]')");              // the real answer, sped up to fit
  fit(mark, 3200);
  await sv("zoom", 470, 200, 1.3, 1000);
  await hold(1900);
  await sv("badge", false);

  await lower("Student", "Every answer shows its source", "Tap a number to see the exact passage");
  await scene(5200, async () => {
  await sv("zoom", 0, 0, 1, 800);
  await click("#msgs .ct", { by: "css", pause: 500 });
  const src = await locate("#pn .src", { by: "css" });
  await sv("spot", src, 6);
  await hold(1300);
  await sv("spot", null);
  await click("#pn .src button", { by: "css", pause: 400 });
  const hl = await locate(".vw mark, .phl, mark", { by: "css" }).catch(() => ({ x: 640, y: 160, w: 10, h: 10 }));
  await sv("zoom", hl.x + hl.w / 2, hl.y + hl.h / 2 + 40, 1.6, 1000);
  await hold(2100);
  await sv("zoom", 0, 0, 1, 800);
  await ev("q('[aria-label=\"Close module\"]').click()");
  await ev("var c=q('[aria-label=\"Close sources\"]');if(c)c.click()");
  await hold(400);
  });

  await lower("Student", "Study tools from every course", "Summary · Quiz · Flashcards, made from the modules");
  await scene(7600, async () => {
  await click(COURSE, { sel: ".it", pause: 500 });
  await click("Summary", { pause: 1200 });
  await click("Flashcards", { pause: 500 });
  await click(".card", { by: "css", pause: 1100 });
  await click("Quiz", { pause: 500 });
  await ev("[].slice.call(d.querySelectorAll('.opt')).forEach(function(o,i){o.id='sv-opt'+i})");
  const opt = await locate("#sv-opt1", { by: "css" });
  await sv("zoom", opt.x + 420, opt.y + 20, 1.45, 900);
  await click("#sv-opt1", { by: "css", pause: 1500 });   // the right answer in the saved quiz
  });

  /* ===== teachers ===== */
  let next = await sectionAt(31000, "02", "For teachers", "Upload. Publish. Understand.", "Their modules become the AI’s source", { acc: FACULTY, role: "faculty" });
  await scene(9000, async () => {
  await lower("Teacher", "Classes at a glance", "Students, live modules and this week’s questions");
  const stats = await ev("var c=[].slice.call(d.querySelectorAll('.card.stat')).filter(vis);if(!c.length)return null;var a=box(c[0]),b=box(c[c.length-1]);return {x:a.x,y:a.y,w:b.x+b.w-a.x,h:a.h}");
  if (stats) await sv("spot", stats, 8);
  await hold(2200);
  await sv("spot", null);
  await lower("Teacher", "Upload once, publish to everyone", "PDF, PowerPoint or Word: ready for students right away");
  await click(FAC_COURSE, { sel: ".it", pause: 600 });
  const up = await ev("var u=find('Upload','button');if(!u)return null;var c=u.closest('.card')||u.parentElement;return box(c)");
  if (up) { await sv("spot", up, 6); await hold(1400); }
  const pub = await ev("var s=[].slice.call(d.querySelectorAll('.sw')).filter(vis)[0];if(!s)return null;var c=s.closest('.card')||s.parentElement;return box(c)");
  if (pub) { await sv("spot", pub, 6); await hold(1400); }
  await sv("spot", null);
  await lower("Teacher", "Know what to review", "See what students ask about each module");
  await click("Insights", { pause: 1800 });
  });

  /* ===== admins ===== */
  next = await sectionAt(Math.max(next + 10000, 42000), "03", "For admins", "Manage. Monitor. Protect.", "The whole campus setup in one place", { acc: ADMIN, role: "admin" });
  await scene(6500, async () => {
  await lower("Admin", "Accounts, courses and AI settings", "Everything the campus server needs, in one place");
  const astats = await ev("var c=[].slice.call(d.querySelectorAll('.card.stat')).filter(vis);if(!c.length)return null;var a=box(c[0]),b=box(c[c.length-1]);return {x:a.x,y:a.y,w:b.x+b.w-a.x,h:a.h}");
  if (astats) await sv("spot", astats, 8);
  await hold(2000);
  await sv("spot", null);
  await lower("Admin", "Privacy built in", "Analytics show totals only, never single students");
  await click("Analytics", { sel: ".it", pause: 2200 });
  });

  /* ===== outro ===== */
  tick();
  let o = Math.max(next + 8000, 52000); if (vclock > o) o = Math.ceil(vclock / 2000) * 2000;
  await until(o);
  await lower(null); await sv("cursorHide"); await sv("spot", null);
  await sv("outro", 0);
  await until(o + 700); await sv("outro", 1);
  await until(o + 1200); await sv("outro", 2);
  await until(o + 1700); await sv("outro", 3);
  await until(o + 2700); await sv("outro", 4);
  await until(o + 3000); await sv("outro", 5);
  await until(o + 3300); await sv("outro", 6);
  await until(o + 4200); await sv("outro", 7);
  await until(o + 7000); await sv("outro", 8);
  await until(o + 8200);
  await rec(false);
  await send("Page.stopScreencast");
  console.log(`Recorded ${frames.length} frames in ${Math.round((Date.now() - realStart) / 1000)} s of real time.`);
}

/* ---------- encode: frames -> video, plus the music ---------- */
async function encode() {
  if (frames.length < 2) throw new Error("no frames were recorded");
  const end = vclock;
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0, ((frames[i + 1]?.vt ?? end) - f.vt) / 1000).toFixed(4)}`);
  list.push(`file '${frames.at(-1).file}'`);
  fs.writeFileSync(path.join(FRAMES, "list.txt"), list.join("\n") + "\n");
  if (!fs.existsSync(MUSIC)) {
    console.log("Downloading the music (once)...");
    const r = await fetch(MUSIC_URL, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.ok) throw new Error("could not download the music: HTTP " + r.status);
    fs.writeFileSync(MUSIC, Buffer.from(await r.arrayBuffer()));
  }
  const secs = end / 1000, mp4 = path.join(OUT, "learnlink-showcase.mp4");
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error",
    "-f", "concat", "-safe", "0", "-i", "list.txt",
    "-ss", String(MUSIC_START), "-t", secs.toFixed(2), "-i", MUSIC,
    "-filter_complex", `[0:v]fps=${FPS},format=yuv420p[v];[1:a]afade=t=in:d=0.6,afade=t=out:st=${(secs - 3.2).toFixed(2)}:d=3.2,volume=0.9[a]`,
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4],
  { cwd: FRAMES, stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed" + (r.error ? ": " + r.error.message : ""));
  console.log(`Saved ${path.relative(ROOT, mp4)} (${secs.toFixed(1)} s, ${frames.length} frames, ~${Math.round(frames.length / secs)} captured fps)`);
}

main().then(encode).catch((e) => { console.error("showcase-video failed: " + e.message); process.exitCode = 1; })
  .finally(async () => { try { ws.close(); } catch {} browser.kill(); await sleep(800); fs.rmSync(PROFILE, { recursive: true, force: true }); });
