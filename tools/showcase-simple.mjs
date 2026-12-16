// LearnLink simple showcase video: a plain ~50 s screen recording of the real system (student, faculty, admin) with
// captions and a title / end card. No music. (For the full promo with music and zooms, see tools/showcase-video.mjs.)
//
//   node tools/showcase-simple.mjs student@bisu.edu.ph:PASS faculty@bisu.edu.ph:PASS admin@bisu.edu.ph:PASS
//
// Needs: the server (npm start), Laragon, Ollama with the model loaded, Chrome or Edge, and ffmpeg on the PATH.
// Output: logs/showcase/learnlink-showcase-simple.mp4 (frames in logs/showcase/frames-simple/ until the next run).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "http://127.0.0.1:3000";
const W = 1280, H = 720;
const QUESTION = "What is the CIA triad?", COURSE = "Information Assurance", FAC_COURSE = process.env.SHOWCASE_FAC_COURSE || "IT 313CCIS";   // the faculty sidebar item: course name + college
const OUT = path.join(ROOT, "logs", "showcase"), FRAMES = path.join(OUT, "frames-simple");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const acc = process.argv.slice(2).map((a) => { const i = a.indexOf(":"); return { email: a.slice(0, i), pw: a.slice(i + 1) }; });
if (acc.length !== 3 || acc.some((a) => !a.email || !a.pw)) {
  console.error("Usage: node tools/showcase-simple.mjs student@bisu.edu.ph:PASS faculty@bisu.edu.ph:PASS admin@bisu.edu.ph:PASS");
  process.exit(1);
}
const [STUDENT, FACULTY, ADMIN] = acc;

/* ---------- browser ---------- */
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((b) => fs.existsSync(b));
if (!BROWSER) { console.error("No Chrome or Edge found."); process.exit(1); }
fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
const PROFILE = path.join(OUT, ".profile-simple-" + process.pid);
const DPORT = 9400 + Math.floor(Math.random() * 400);
const browser = spawn(BROWSER, ["--headless=new", `--remote-debugging-port=${DPORT}`, `--user-data-dir=${PROFILE}`, "--no-first-run",
  "--disable-gpu", "--hide-scrollbars", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
let ws, seq = 0;
const pending = {};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending[id] = { res, rej }; ws.send(JSON.stringify({ id, method, params })); });

/* ---------- recording: screencast frames on a video clock (speed > 1 fast-forwards, paused = cut) ---------- */
const frames = [];
let vclock = 0, lastReal = Date.now(), speed = 1, recording = false;
function tick() { const now = Date.now(); if (recording) vclock += (now - lastReal) / speed; lastReal = now; }
const setSpeed = (s) => { tick(); speed = s; };
function onFrame(p) {
  if (p.sessionId) send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
  tick();
  if (!recording) return;
  const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
  fs.writeFileSync(path.join(FRAMES, file), Buffer.from(p.data, "base64"));
  frames.push({ file, vt: vclock });
}
// Starting to record takes one frame by hand: a still screen sends no screencast frames.
async function rec(on) {
  tick(); recording = on;
  if (on) { const img = await send("Page.captureScreenshot", { format: "jpeg", quality: 88 }); onFrame({ data: img.data }); }
}
const hold = (ms) => sleep(ms * speed);

/* ---------- page helpers ---------- */
// Runs JS in the app (inside login.html's frame #fr when it is open). Helpers: q(css), find(text), vis(el).
const ev = async (js, top = false) => {
  const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async function(){
    var F=document.getElementById('fr'),W=(!${top}&&F&&F.classList.contains('show'))?F.contentWindow:window,d=W.document;
    function q(s){return d.querySelector(s)}
    function vis(x){var r=x.getBoundingClientRect();return r.width>0&&r.height>0}
    function find(t,sel){return [].slice.call(d.querySelectorAll(sel||'button,a,.it,.mod,.card,[onclick]')).filter(function(x){return vis(x)&&(x.getAttribute('data-t')||x.textContent.trim())===t})[0]}
    ${js}})()` });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]);
  return r.result.value;
};
// The overlay (captions, title cards, cursor) lives in the top page, above the app frame.
const OVERLAY = `(function(){if(document.getElementById('sv-cap'))return;var s=document.createElement('style');s.textContent=
'#sv-cap{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);opacity:0;transition:opacity .35s,transform .35s;z-index:2147483646;background:rgba(0,37,131,.94);color:#fff;font:600 21px/1.35 "Segoe UI",system-ui,sans-serif;padding:12px 26px;border-radius:14px;border-bottom:4px solid #FFB800;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:1000px;text-align:center;pointer-events:none}'+
'#sv-cap.on{opacity:1;transform:translate(-50%,0)}#sv-cap small{display:block;font-weight:700;font-size:13px;letter-spacing:.12em;color:#FFB800;text-transform:uppercase;margin-bottom:2px}'+
'#sv-card{position:fixed;inset:0;z-index:2147483647;background:radial-gradient(circle at 30% 20%,#0a3bb8,#002583 55%,#001652);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:"Segoe UI",system-ui,sans-serif;opacity:0;transition:opacity .5s;pointer-events:none;text-align:center}'+
'#sv-card.on{opacity:1}#sv-card h1{font-size:64px;margin:0;font-weight:800}#sv-card p{margin:0;font-size:24px;opacity:.92}#sv-card .gold{color:#FFB800;font-weight:700;font-size:18px;letter-spacing:.14em;text-transform:uppercase}#sv-card .row{display:flex;gap:12px;margin-top:14px}#sv-card .row span{border:1.5px solid rgba(255,255,255,.4);border-radius:99px;padding:8px 18px;font-size:17px}'+
'#sv-cur{position:fixed;left:640px;top:400px;z-index:2147483645;width:26px;height:26px;pointer-events:none;transition:left .55s cubic-bezier(.4,0,.2,1),top .55s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}'+
'#sv-cur i{position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:rgba(255,184,0,.55);transform:scale(0);opacity:0}#sv-cur.clk i{animation:svc .45s ease-out}@keyframes svc{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.6);opacity:0}}';
document.head.appendChild(s);document.body.insertAdjacentHTML('beforeend','<div id="sv-cap"></div><div id="sv-card"></div><div id="sv-cur"><i></i><svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.7.9 3.9 7.6-2.9 1.4-3.9-7.7L4 20z" fill="#fff" stroke="#0A1A45" stroke-width="1.6" stroke-linejoin="round"/></svg></div>')})()`;
const overlay = () => ev(OVERLAY, true);
const caption = (title, text) => ev(`var c=document.getElementById('sv-cap');${text == null ? "c.classList.remove('on')" :
  `c.innerHTML=${JSON.stringify((title ? `<small>${title}</small>` : "") + text)};c.classList.add('on')`}`, true);
const card = (html) => ev(`var c=document.getElementById('sv-card');${html == null ? "c.classList.remove('on')" : `c.innerHTML=${JSON.stringify(html)};c.classList.add('on')`}`, true);

// Moves the cursor to an element in the app (found by its text, or by css with by:"css"), then clicks it.
async function click(target, { by = "text", sel, pause = 250 } = {}) {
  const pos = await ev(`var e=${by === "css" ? `[].slice.call(d.querySelectorAll(${JSON.stringify(target)})).filter(vis)[0]` : `find(${JSON.stringify(target)}${sel ? "," + JSON.stringify(sel) : ""})`};
    if(!e)throw new Error(${JSON.stringify("not found: " + target)});e.scrollIntoView({block:'nearest'});var r=e.getBoundingClientRect(),o={x:0,y:0};
    if(W!==window){var f=document.getElementById('fr').getBoundingClientRect();o={x:f.left,y:f.top}}
    window.__svT=e;return {x:o.x+r.left+Math.min(r.width/2,60),y:o.y+r.top+r.height/2}`);
  await ev(`var c=document.getElementById('sv-cur');c.style.left='${pos.x}px';c.style.top='${pos.y}px'`, true);
  await hold(650);
  await ev(`var c=document.getElementById('sv-cur');c.classList.remove('clk');void c.offsetWidth;c.classList.add('clk')`, true);
  await ev("window.__svT.click()");
  await hold(pause);
}
// Types text into an input, a few characters at a time, like a person.
async function type(css, text, perChar = 45) {
  await click(css, { by: "css", pause: 100 });
  for (let i = 1; i <= text.length; i++) {
    await ev(`var e=q(${JSON.stringify(css)});e.value=${JSON.stringify(text.slice(0, i))};e.dispatchEvent(new Event('input',{bubbles:true}))`);
    await sleep(perChar);
  }
}
async function waitFor(js, timeout = 120000) {
  const t = Date.now();
  while (Date.now() - t < timeout) { if (await ev(`return !!(${js})`).catch(() => false)) return true; await sleep(250); }
  throw new Error("timed out waiting for: " + js);
}
// Logs in without showing it (between the parts of the video, while recording is paused).
async function login(a) {
  await send("Network.clearBrowserCookies");
  await send("Page.navigate", { url: BASE + "/login.html" });
  await sleep(1800);
  await ev("localStorage.setItem('ll_tour_v1','1')", true);   // the student first-run tour is not part of the video
  await overlay();
  await ev(`q('#em').value=${JSON.stringify(a.email)};q('#pw').value=${JSON.stringify(a.pw)};W.go()`, true);
  await waitFor("document.getElementById('fr')&&document.getElementById('fr').classList.contains('show')&&q('#app,#root,.card')", 20000);
  await sleep(1500);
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
  };
  await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await send("Network.clearBrowserCookies");
  await send("Page.navigate", { url: BASE + "/login.html" });
  await sleep(1500);
  await ev("localStorage.setItem('ll_tour_v1','1')", true);
  await overlay();
  await send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  // 1. Title card
  await card(`<div class="gold">BISU Balilihan · Capstone</div><h1>LearnLink</h1><p>Ask questions. Get answers from your teachers’ own modules, with sources.</p>`);
  await sleep(700);
  await rec(true);
  await hold(3600);
  await card(null);
  await hold(600);

  // 2. Student: log in, ask, sources
  await caption("Student", "Students log in with their BISU email");
  setSpeed(1.6);
  await type("#em", STUDENT.email, 30);
  await type("#pw", STUDENT.pw, 50);
  await click("Log in", { sel: "button", pause: 0 });
  await waitFor("document.getElementById('fr')&&document.getElementById('fr').classList.contains('show')&&q('#askInput')", 20000);
  setSpeed(1);
  await hold(900);
  await caption("Student", "Ask anything about the lessons, in English, Filipino or Taglish");
  await type("#askInput", QUESTION, 55);
  await hold(300);
  await click("[aria-label=Send]", { by: "css", pause: 0 });
  await caption("Student", "The local AI answers from the teachers’ modules on the campus server");
  setSpeed(3);                                   // fast-forward while the AI writes
  await waitFor("q('[aria-label=\"Not helpful\"]')");
  setSpeed(1);
  await hold(1600);
  await caption("Student", "Every answer shows its sources: tap one to see the exact passage");
  await click("#msgs .ct", { by: "css", pause: 1300 });
  await click("#pn .src button", { by: "css", pause: 2400 });
  await ev("q('[aria-label=\"Close module\"]').click()");
  await ev("var c=q('[aria-label=\"Close sources\"]');if(c)c.click()");
  await hold(300);

  // 3. Student: study tools (Flashcards before Quiz, so leaving a quiz never asks "Leave this quiz?")
  await caption("Student", "Summary, Quiz and Flashcards, made from each course’s modules");
  await click(COURSE, { sel: ".it", pause: 600 });
  await click("Summary", { pause: 1900 });
  await click("Flashcards", { pause: 900 });
  await click(".card", { by: "css", pause: 1500 });
  await click("Quiz", { pause: 900 });
  await ev("[].slice.call(d.querySelectorAll('.opt')).forEach(function(o,i){o.id='sv-opt'+i})");
  await click("#sv-opt1", { by: "css", pause: 1800 });   // the right answer in the saved quiz

  // 4. Faculty
  await caption(null);
  await rec(false);
  await login(FACULTY);
  await rec(true);
  await caption("Faculty", "Teachers see how their classes are using LearnLink");
  await hold(2600);
  await caption("Faculty", "They upload modules (PDF, PowerPoint, Word) and publish them to students");
  await click(FAC_COURSE, { sel: ".it", pause: 3000 });
  await caption("Faculty", "Insights show what students ask, so teachers know what to review");
  await click("Insights", { pause: 2800 });

  // 5. Admin
  await caption(null);
  await rec(false);
  await login(ADMIN);
  await rec(true);
  await caption("Admin", "The admin manages accounts, courses and the AI settings");
  await hold(2700);
  await caption("Admin", "Campus-wide analytics show totals only, no individual student tracking");
  await click("Analytics", { sel: ".it", pause: 2800 });
  await caption(null);

  // 6. End card
  await card(`<div class="gold">Local-first</div><h1>LearnLink</h1><p>Runs on the campus server with a local AI: answers work without internet.</p>
    <div class="row"><span>Teachers’ modules first</span><span>Sources on every answer</span><span>Summary · Quiz · Flashcards</span></div>`);
  await hold(4200);
  await rec(false);
  await send("Page.stopScreencast");
}

/* ---------- encode ---------- */
function encode() {
  if (frames.length < 2) throw new Error("no frames were recorded");
  const end = vclock;
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${(((frames[i + 1]?.vt ?? end) - f.vt) / 1000).toFixed(4)}`);
  list.push(`file '${frames.at(-1).file}'`);
  fs.writeFileSync(path.join(FRAMES, "list.txt"), list.join("\n") + "\n");
  const mp4 = path.join(OUT, "learnlink-showcase-simple.mp4");
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt",
    "-vf", `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", mp4],
  { cwd: FRAMES, stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed" + (r.error ? ": " + r.error.message : ""));
  console.log(`Saved ${path.relative(ROOT, mp4)} (${(end / 1000).toFixed(1)} s, ${frames.length} frames)`);
}

main().then(encode).catch((e) => { console.error("showcase-simple failed: " + e.message); process.exitCode = 1; })
  .finally(async () => { try { ws.close(); } catch {} browser.kill(); await sleep(800); fs.rmSync(PROFILE, { recursive: true, force: true }); });
