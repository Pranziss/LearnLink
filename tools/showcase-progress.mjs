// LearnLink progress video: a ~1.5-2 min screen recording of the real system as it is now, with captions and cards:
// where the project stands, the student / faculty / admin features, how the answers are made, and what is next.
//
//   node tools/showcase-progress.mjs [--student 9] [--faculty 10] [--admin 5] [--join CODE]
//
// Logs in by writing PHP session files (no passwords), so it only works on the machine that runs Laragon
// (SESSION_DIR, default C:/laragon/tmp = session.save_path in php.ini). The ids are users.id of the three accounts.
// --join CODE: the student joins a class with this code on camera (they must not be in that course yet).
// The course the admin creates on camera is deleted at the end. The student's question is saved in their chat history.
// Needs: the server (npm start), Laragon, Ollama with the model loaded, Chrome or Edge, and ffmpeg on the PATH.
// Output: logs/showcase/learnlink-progress.mp4 (frames in logs/showcase/frames-progress/ until the next run).
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "http://127.0.0.1:3000", W = 1280, H = 720;
const SESSION_DIR = process.env.SESSION_DIR || "C:/laragon/tmp";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > -1 ? process.argv[i + 1] : d; };
const IDS = { student: +arg("student", 9), faculty: +arg("faculty", 10), admin: +arg("admin", 5) }, JOIN = arg("join", "");
const QUESTION = "What is the CIA triad?", COURSE = "Information Assurance", FAC_COURSE = process.env.SHOWCASE_FAC_COURSE || "IT 313CCIS";
const OUT = path.join(ROOT, "logs", "showcase"), FRAMES = path.join(OUT, "frames-progress");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [k, id] of Object.entries(IDS)) fs.writeFileSync(path.join(SESSION_DIR, `sess_llshow${k}`), `uid|i:${id};`);

/* ---------- browser ---------- */
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((b) => fs.existsSync(b));
if (!BROWSER) { console.error("No Chrome or Edge found."); process.exit(1); }
fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
const PROFILE = path.join(OUT, ".profile-progress-" + process.pid);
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
async function rec(on) {
  tick(); recording = on;
  if (on) { const img = await send("Page.captureScreenshot", { format: "jpeg", quality: 88 }); onFrame({ data: img.data }); }
}
const hold = (ms) => sleep(ms * speed);

/* ---------- page helpers ---------- */
// Runs JS in the app (inside login.html's frame #fr when it is open). Helpers: q(css), vis(el), find(text[, sel]) = exact
// text, has(text[, sel]) = first visible element whose text starts with it.
const ev = async (js, top = false) => {
  const r = await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression: `(async function(){
    var F=document.getElementById('fr'),W=(!${top}&&F&&F.classList.contains('show'))?F.contentWindow:window,d=W.document;
    function q(s){return d.querySelector(s)}
    function vis(x){var r=x.getBoundingClientRect();return r.width>0&&r.height>0}
    function all(sel){return [].slice.call(d.querySelectorAll(sel||'button,a,.it,.mod,.card,[onclick]')).filter(vis)}
    function find(t,sel){return all(sel).filter(function(x){return (x.getAttribute('data-t')||x.textContent.trim())===t})[0]}
    function has(t,sel){return all(sel).filter(function(x){return x.textContent.trim().indexOf(t)===0})[0]}
    ${js}})()` });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split("\n")[0]);
  return r.result.value;
};
// The overlay (captions, cards, cursor) lives in the top page, above the app frame.
const OVERLAY = `(function(){if(document.getElementById('sv-cap'))return;var s=document.createElement('style');s.textContent=
'#sv-cap{position:fixed;left:50%;bottom:26px;transform:translate(-50%,20px);opacity:0;transition:opacity .35s,transform .35s;z-index:2147483646;background:rgba(0,37,131,.94);color:#fff;font:600 21px/1.35 "Segoe UI",system-ui,sans-serif;padding:12px 26px;border-radius:14px;border-bottom:4px solid #FFB800;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:1000px;text-align:center;pointer-events:none}'+
'#sv-cap.on{opacity:1;transform:translate(-50%,0)}#sv-cap small{display:block;font-weight:700;font-size:13px;letter-spacing:.12em;color:#FFB800;text-transform:uppercase;margin-bottom:2px}'+
'#sv-card{position:fixed;inset:0;z-index:2147483647;background:radial-gradient(circle at 30% 20%,#0a3bb8,#002583 55%,#001652);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:"Segoe UI",system-ui,sans-serif;opacity:0;transition:opacity .5s;pointer-events:none;text-align:center}'+
'#sv-card.on{opacity:1}#sv-card h1{font-size:64px;margin:0;font-weight:800}#sv-card h2{font-size:38px;margin:0 0 6px;font-weight:800}#sv-card p{margin:0;font-size:22px;opacity:.92}'+
'#sv-card .gold{color:#FFB800;font-weight:700;font-size:17px;letter-spacing:.14em;text-transform:uppercase}#sv-card .row{display:flex;gap:12px;margin-top:14px;flex-wrap:wrap;justify-content:center}#sv-card .row span{border:1.5px solid rgba(255,255,255,.4);border-radius:99px;padding:8px 18px;font-size:17px}'+
'#sv-card .cols{display:flex;gap:28px;text-align:left;margin-top:6px}#sv-card .col{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18);border-radius:18px;padding:18px 24px;width:470px}'+
'#sv-card .col b{display:block;font-size:15px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}#sv-card ul{margin:0;padding:0;list-style:none}#sv-card li{font-size:18px;line-height:1.5;padding-left:28px;position:relative}'+
'#sv-card .done li:before{content:"\\\\2713";position:absolute;left:2px;color:#5BE39A;font-weight:800}#sv-card .next li:before{content:"\\\\2192";position:absolute;left:2px;color:#FFB800;font-weight:800}'+
'#sv-card .flow{display:flex;align-items:stretch;gap:10px;margin-top:4px}#sv-card .box{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);border-radius:14px;padding:12px 14px;width:190px;font-size:15px;line-height:1.35;text-align:left}'+
'#sv-card .box b{display:block;font-size:16px;color:#FFB800;margin-bottom:4px}#sv-card .ar{align-self:center;font-size:26px;color:#FFB800}'+
'#sv-cur{position:fixed;left:640px;top:400px;z-index:2147483645;width:26px;height:26px;pointer-events:none;transition:left .55s cubic-bezier(.4,0,.2,1),top .55s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}'+
'#sv-cur i{position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:rgba(255,184,0,.55);transform:scale(0);opacity:0}#sv-cur.clk i{animation:svc .45s ease-out}@keyframes svc{0%{transform:scale(.2);opacity:1}100%{transform:scale(1.6);opacity:0}}';
document.head.appendChild(s);document.body.insertAdjacentHTML('beforeend','<div id="sv-cap"></div><div id="sv-card"></div><div id="sv-cur"><i></i><svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 11.5-6.7.9 3.9 7.6-2.9 1.4-3.9-7.7L4 20z" fill="#fff" stroke="#0A1A45" stroke-width="1.6" stroke-linejoin="round"/></svg></div>')})()`;
const overlay = () => ev(OVERLAY, true);
const caption = (title, text) => ev(`var c=document.getElementById('sv-cap');${text == null ? "c.classList.remove('on')" :
  `c.innerHTML=${JSON.stringify((title ? `<small>${title}</small>` : "") + text)};c.classList.add('on')`}`, true);
const card = (html) => ev(`var c=document.getElementById('sv-card');${html == null ? "c.classList.remove('on')" : `c.innerHTML=${JSON.stringify(html)};c.classList.add('on')`}`, true);

// Moves the cursor to an element (by:"text" exact text, "has" text it starts with, "css"), then clicks it.
async function click(target, { by = "text", sel, pause = 250 } = {}) {
  const pick = by === "css" ? `all(${JSON.stringify(target)})[0]` : `${by === "has" ? "has" : "find"}(${JSON.stringify(target)}${sel ? "," + JSON.stringify(sel) : ""})`;
  const pos = await ev(`var e=${pick};
    if(!e)throw new Error(${JSON.stringify("not found: " + target)});e.scrollIntoView({block:'nearest'});var r=e.getBoundingClientRect(),o={x:0,y:0};
    if(W!==window){var f=document.getElementById('fr').getBoundingClientRect();o={x:f.left,y:f.top}}
    window.__svT=e;return {x:o.x+r.left+Math.min(r.width/2,60),y:o.y+r.top+r.height/2}`);
  await ev(`var c=document.getElementById('sv-cur');c.style.left='${pos.x}px';c.style.top='${pos.y}px'`, true);
  await hold(650);
  await ev(`var c=document.getElementById('sv-cur');c.classList.remove('clk');void c.offsetWidth;c.classList.add('clk')`, true);
  await ev("window.__svT.click()");
  await hold(pause);
}
// Types into an input a few characters at a time, like a person.
async function type(css, text, perChar = 45) {
  await click(css, { by: "css", pause: 100 });
  for (let i = 1; i <= text.length; i++) {
    await ev(`var e=q(${JSON.stringify(css)});e.value=${JSON.stringify(text.slice(0, i))};e.dispatchEvent(new Event('input',{bubbles:true}))`);
    await sleep(perChar);
  }
}
// Picks an option in a select (by its visible text), with the cursor.
async function choose(css, text) {
  await click(css, { by: "css", pause: 150 });
  await ev(`var e=q(${JSON.stringify(css)}),o=[].slice.call(e.options).filter(function(o){return o.textContent===${JSON.stringify(text)}})[0];
    if(!o)throw new Error('no option ${text}');e.value=o.value;e.dispatchEvent(new Event('change',{bubbles:true}))`);
  await hold(250);
}
async function waitFor(js, timeout = 120000) {
  const t = Date.now();
  while (Date.now() - t < timeout) { if (await ev(`return !!(${js})`).catch(() => false)) return true; await sleep(250); }
  throw new Error("timed out waiting for: " + js);
}
// Switches account without showing it (while recording is paused): session cookie, then login.html opens the app.
async function loginAs(role) {
  await send("Network.clearBrowserCookies");
  await send("Network.setCookie", { name: "learnlink", value: "llshow" + role, url: BASE });
  await send("Page.navigate", { url: BASE + "/login.html" });
  await sleep(1200);
  await overlay();
  await waitFor("document.getElementById('fr')&&document.getElementById('fr').classList.contains('show')&&q('#app,#root,.card')&&!d.documentElement.classList.contains('ll-wait')", 30000);
  await sleep(1500);
}

/* ---------- the cards ---------- */
const TITLE = `<div class="gold">BISU Balilihan · Capstone · Progress, December 2026</div><h1>LearnLink</h1>
  <p>A study assistant that answers from the teachers’ own modules, with sources, on the campus server.</p>`;
const WHERE = `<div class="gold">Where the project is now</div><h2>The core system works end to end</h2><div class="cols">
  <div class="col done"><b style="color:#5BE39A">Done and working</b><ul>
    <li>Accounts: sign-up with BISU email, one login</li><li>AI answers with sources (17/17 tests, ~2 s)</li>
    <li>Summary, Quiz, Flashcards from each module</li><li>Google Classroom sync (Materials only)</li>
    <li>Sections and join codes: students see only their classes</li><li>Admin AI settings, course details, audit log</li></ul></div>
  <div class="col next"><b style="color:#FFB800">Next</b><ul>
    <li>One Classroom class per section</li><li>Move students between sections, semesters</li>
    <li>Teacher review of AI-made quizzes</li><li>Real modules from the teachers</li>
    <li>Set up on the campus server (HTTPS, backups)</li><li>Pilot with real classes, SUS survey</li></ul></div></div>`;
const METHOD = `<div class="gold">How an answer is made</div><h2>Local-first: no cloud AI, no cost per question</h2><div class="flow">
  <div class="box"><b>1. Teachers’ modules</b>PDF, PowerPoint, Word or Classroom files; the text is extracted (PHP + MySQL)</div><div class="ar">→</div>
  <div class="box"><b>2. Hybrid search</b>Keywords (BM25) + meaning (nomic-embed-text), merged with rank fusion</div><div class="ar">→</div>
  <div class="box"><b>3. Relevance gate</b>Only passages that really match; the admin sets how strict</div><div class="ar">→</div>
  <div class="box"><b>4. Local AI</b>gemma3:4b on Ollama, on the campus GPU, one question at a time</div><div class="ar">→</div>
  <div class="box"><b>5. Answer</b>Streamed with [1] sources; not in the modules = said so</div></div>
  <div class="row"><span>HTML / CSS / JS</span><span>Node.js server</span><span>PHP + MySQL (Laragon)</span><span>Ollama</span></div>`;
const END = `<div class="gold">Local-first</div><h1>LearnLink</h1><p>Teachers’ modules first · Sources on every answer · Runs on campus</p>
  <div class="row"><span>Student</span><span>Faculty</span><span>Admin</span></div>`;

/* ---------- the video ---------- */
let createdCourse = null;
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
  // the student first-run tour is not part of the video: mark it seen before any page script runs
  await send("Page.addScriptToEvaluateOnNewDocument", { source: "try{localStorage.setItem('ll_tour_v1','1')}catch(e){}" });
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await loginAs("student");
  await send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  // 1. Title and where we are
  await card(TITLE);
  await sleep(700);
  await rec(true);
  await hold(3400);
  await card(WHERE);
  await hold(7500);
  await card(null);
  await hold(600);

  // 2. Student: ask, sources, join a class, study tools (the quiz last: leaving a quiz asks "Leave this quiz?")
  await caption("Student", "Students ask about their lessons, in English, Filipino or Taglish");
  await type("#askInput", QUESTION, 55);
  await hold(300);
  await click("[aria-label=Send]", { by: "css", pause: 0 });
  await caption("Student", "The local AI answers only from the teachers’ modules");
  setSpeed(3);                                   // fast-forward while the AI writes
  await waitFor("q('[aria-label=\"Not helpful\"]')");
  setSpeed(1);
  await hold(1500);
  await caption("Student", "Every answer has sources: one tap shows the exact passage in the module");
  await click("#msgs .ct", { by: "css", pause: 1200 });
  await click("#pn .src button", { by: "css", pause: 2400 });
  await ev("q('[aria-label=\"Close module\"]').click()");
  await ev("var c=q('[aria-label=\"Close sources\"]');if(c)c.click()");
  await hold(300);
  if (JOIN) {
    await caption("Student", "New: students join a class with their teacher’s code, and see only their classes");
    await click("Join a class", { sel: ".it", pause: 400 });
    await type("#joinCode", JOIN, 110);
    await click("Join", { sel: "button", pause: 0 });
    await waitFor("!q('#joinCode')", 15000);
    await hold(2600);
  }

  await caption("Student", "Summary, Quiz and Flashcards, made by the AI from each module");
  await click(COURSE, { sel: ".it", pause: 600 });
  await click("Summary", { pause: 1900 });
  await click("Flashcards", { pause: 800 });
  await click(".card", { by: "css", pause: 1400 });
  await click("Quiz", { pause: 800 });
  await ev("[].slice.call(d.querySelectorAll('.opt')).forEach(function(o,i){o.id='sv-opt'+i})");
  await click("#sv-opt1", { by: "css", pause: 1600 });
  // 3. Faculty
  await caption(null);
  await rec(false);
  await loginAs("faculty");
  await rec(true);
  await caption("Faculty", "Teachers see how their classes use LearnLink");
  await hold(2600);
  await caption("Faculty", "They upload modules (PDF, PowerPoint, Word) and publish them to students");
  await click(FAC_COURSE, { sel: ".it", pause: 2600 });
  await caption("Faculty", "New: sections with join codes, so each class gets only its own course");
  await click("Students", { by: "has", sel: "button", pause: 3000 });
  await caption("Faculty", "Google Classroom sync brings in Materials as drafts for the teacher to publish");
  await click("Classroom", { by: "has", sel: "button", pause: 2800 });
  await caption("Faculty", "Insights show what students ask and what the modules don’t cover yet");
  await click("Insights", { by: "has", sel: "button", pause: 2800 });

  // 4. Admin
  await caption(null);
  await rec(false);
  await loginAs("admin");
  await rec(true);
  await caption("Admin", "The admin manages accounts, courses and the AI settings");
  await hold(2200);
  await click("Courses", { sel: ".it", pause: 900 });
  await caption("Admin", "New today: subject code, program, year level and semester for each course");
  await click("button[onclick=\"addC()\"]", { by: "css", pause: 500 });
  await type("#c_c", "IT 313", 70);
  await type("#c_n", "Systems Integration and Architecture", 28);
  await choose("#c_col", "College of Computing and Information Sciences (CCIS)");
  await choose("#c_prg", "BS Information Technology");
  await choose("#c_yr", "3rd year");
  await hold(700);
  await caption("Admin", "Two teachers can now teach the same subject: each gets their own course");
  await click("#mdh button.p", { by: "css", pause: 0 });
  await waitFor("W.CRS&&W.CRS.some(function(c){return c.n==='Systems Integration and Architecture'})", 15000);
  createdCourse = await ev("return W.CRS.filter(function(c){return c.n==='Systems Integration and Architecture'})[0].dbid");
  await ev("var e=all('.card').filter(function(x){return x.textContent.indexOf('Systems Integration and Architecture')>-1})[0];if(e)e.scrollIntoView({block:'center'})");
  await hold(3000);
  await caption("Admin", "AI settings: how closely answers must match the modules, tested on the real search");
  await click("AI settings", { sel: ".it", pause: 500 });
  await type("#pq", "What is the CIA triad?", 40);
  await click("Preview", { sel: "button", pause: 0 });
  await waitFor("d.body.innerText.indexOf('Preview')>-1&&q('.card .sm')", 20000).catch(() => {});
  await hold(3200);
  await caption("Admin", "Campus-wide analytics: totals only, no tracking of individual students");
  await click("Analytics", { sel: ".it", pause: 2600 });
  await caption(null);

  // 5. How it works, end
  await card(METHOD);
  await hold(8000);
  await card(END);
  await hold(3600);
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
  const mp4 = path.join(OUT, "learnlink-progress.mp4");
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt",
    "-vf", `fps=30,scale=${W}:${H}:flags=lanczos,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-movflags", "+faststart", mp4],
  { cwd: FRAMES, stdio: "inherit" });
  if (r.status !== 0) throw new Error("ffmpeg failed" + (r.error ? ": " + r.error.message : ""));
  console.log(`Saved ${path.relative(ROOT, mp4)} (${(end / 1000).toFixed(1)} s, ${frames.length} frames)`);
}

// Off camera: delete the course made in the video, drop the session files.
async function cleanup() {
  if (createdCourse) await ev(`return W.aapi("courses?action=delete_course",{course_id:${JSON.stringify(createdCourse)}}).then(function(){return 1})`).catch((e) => console.error("Could not delete the test course " + createdCourse + ": " + e.message));
  for (const k of Object.keys(IDS)) try { fs.unlinkSync(path.join(SESSION_DIR, `sess_llshow${k}`)); } catch {}
}

main().then(encode).catch((e) => { console.error("showcase-progress failed: " + e.message); process.exitCode = 1; })
  .finally(async () => { await cleanup().catch(() => {}); try { ws.close(); } catch {} browser.kill(); await sleep(800); fs.rmSync(PROFILE, { recursive: true, force: true }); });
