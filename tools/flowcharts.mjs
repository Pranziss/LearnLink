// LearnLink flowcharts for the paper, in the classic black-and-white style (terminator, Choice parallelogram,
// "If choice==1" diamonds with Y/N, processes, database, display, off-page connectors linking one chart per user).
//
//   node tools/flowcharts.mjs
//
// Writes docs/flowcharts/<n>-<name>.svg and .png (2x, for Word). Needs Chrome or Edge for the PNGs.
// Each chart is laid out by hand below (x, y = centre of a shape, in pixels); edit the text or positions and rerun.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "flowcharts");
const FS = 13, CH = FS * 0.53;   // font size, rough width of one character

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function wrap(text, width) {      // words into lines that fit width (px)
  const max = Math.max(6, Math.floor(width / CH)), out = [];
  let line = "";
  for (const w of String(text).split(" ")) {
    if (line && (line + " " + w).length > max) { out.push(line); line = w; } else line = line ? line + " " + w : w;
  }
  if (line) out.push(line);
  return out;
}

class Chart {
  constructor(w, h) { this.w = w; this.h = h; this.parts = []; }
  add(s) { this.parts.push(s); }
  text(x, y, lines, anchor = "middle") {
    const lh = FS + 3, y0 = y - ((lines.length - 1) * lh) / 2;
    this.add(lines.map((l, i) => `<text x="${x}" y="${y0 + i * lh}" text-anchor="${anchor}" dominant-baseline="middle">${esc(l)}</text>`).join(""));
  }
  node(x, y, w, h) { return { x, y, w, h, top: [x, y - h / 2], bottom: [x, y + h / 2], left: [x - w / 2, y], right: [x + w / 2, y] }; }
  term(x, y, t, w = 100, h = 40) { this.add(`<ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${h / 2}"/>`); this.text(x, y, [t]); return this.node(x, y, w, h); }
  proc(x, y, t, w = 160) {
    const lines = wrap(t, w - 14), h = Math.max(36, lines.length * (FS + 3) + 14);
    this.add(`<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`); this.text(x, y, lines); return this.node(x, y, w, h);
  }
  // parallelogram: a "Choice" menu (title + numbered lines, left aligned) or one centred input line
  io(x, y, lines, w = 200, h) {
    const k = 18; h = h || Math.max(44, lines.length * (FS + 4) + 16);
    this.add(`<polygon points="${x - w / 2 + k},${y - h / 2} ${x + w / 2},${y - h / 2} ${x + w / 2 - k},${y + h / 2} ${x - w / 2},${y + h / 2}"/>`);
    if (lines.length === 1) this.text(x, y, lines);
    else {
      const lh = FS + 4, y0 = y - ((lines.length - 1) * lh) / 2;
      this.add(lines.map((l, i) => `<text x="${x - w / 2 + k + 8 + (i ? 14 : 0)}" y="${y0 + i * lh}" dominant-baseline="middle">${esc(l)}</text>`).join(""));
    }
    const n = this.node(x, y, w, h); n.left = [x - w / 2 + k / 2, y]; n.right = [x + w / 2 - k / 2, y]; return n;
  }
  dec(x, y, cond, w = 120, h = 80) {
    this.add(`<polygon points="${x},${y - h / 2} ${x + w / 2},${y} ${x},${y + h / 2} ${x - w / 2},${y}"/>`);
    this.text(x, y, ["If", ...wrap(cond, w * 0.62)]); return this.node(x, y, w, h);
  }
  db(x, y, t = "Database", w = 110, h = 52) {
    const ry = 8;
    this.add(`<path d="M${x - w / 2},${y - h / 2 + ry} a${w / 2},${ry} 0 0 1 ${w},0 v${h - 2 * ry} a${w / 2},${ry} 0 0 1 ${-w},0 z M${x - w / 2},${y - h / 2 + ry} a${w / 2},${ry} 0 0 0 ${w},0"/>`);
    this.text(x, y + 4, [t]); return this.node(x, y, w, h);
  }
  disp(x, y, t, w = 170) {     // display (shown on screen)
    const lines = wrap(t, w - 30), h = Math.max(38, lines.length * (FS + 3) + 14), a = 16;
    this.add(`<path d="M${x - w / 2},${y} L${x - w / 2 + a},${y - h / 2} H${x + w / 2 - a} Q${x + w / 2 + a / 2},${y} ${x + w / 2 - a},${y + h / 2} H${x - w / 2 + a} Z"/>`);
    this.text(x + 2, y, lines); return this.node(x, y, w, h);
  }
  // off-page connector: pentagon pointing down (or right, at the start of a chart)
  off(x, y, label, dir = "down", s = 40) {
    const h = s / 2;
    const pts = dir === "down" ? `${x - h},${y - h} ${x + h},${y - h} ${x + h},${y + h * 0.4} ${x},${y + h} ${x - h},${y + h * 0.4}`
      : `${x - s * 0.7},${y - h} ${x + s * 0.3},${y - h} ${x + s * 0.7},${y} ${x + s * 0.3},${y + h} ${x - s * 0.7},${y + h}`;
    this.add(`<polygon points="${pts}"/>`); this.text(dir === "down" ? x : x - 4, dir === "down" ? y - 3 : y, [label]);
    const n = dir === "down" ? this.node(x, y, s, s) : this.node(x, y, s * 1.4, s); return n;
  }
  conn(x, y, label, r = 16) { this.add(`<circle cx="${x}" cy="${y}" r="${r}"/>`); this.text(x, y, [label]); return this.node(x, y, 2 * r, 2 * r); }
  // a flow line through points; label (Y / N) next to where it starts
  line(pts, label) {
    this.add(`<polyline class="ln" points="${pts.map((p) => p.join(",")).join(" ")}" marker-end="url(#ar)"/>`);
    if (label) {
      const [a, b] = pts, vert = a[0] === b[0], left = b[0] < a[0];
      this.add(`<text x="${a[0] + (vert ? 8 : left ? -20 : 10)}" y="${a[1] + (vert ? 14 : -7)}" font-size="12">${label}</text>`);
    }
  }
  svg(title) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" font-family="Arial, Helvetica, sans-serif" font-size="${FS}">
<title>${esc(title)}</title>
<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#000"/></marker>
<style>ellipse,rect,polygon,path,circle{fill:#fff;stroke:#000;stroke-width:1.6}.ln{fill:none;stroke:#000;stroke-width:1.3}text{fill:#000}</style></defs>
<rect width="100%" height="100%" style="fill:#fff;stroke:none"/>
${this.parts.join("\n")}
</svg>`;
  }
}
const H = (c, a, b, label) => c.line([a.right, b.left], label);                  // straight right
const V = (c, a, b, label) => c.line([a.bottom, b.top], label);                  // straight down

/* ---------------- Figure 1: Log in and sign up ---------------- */
function main() {
  const c = new Chart(1270, 790);
  const start = c.term(80, 70, "Start");
  const ch = c.io(255, 70, ["Choice", "1. Log in", "2. Sign up (student)", "3. Forgot password"], 200, 90);
  const d1 = c.dec(440, 70, "choice==1"), d2 = c.dec(700, 70, "choice==2"), d3 = c.dec(1060, 70, "choice==3");
  const end1 = c.term(1210, 70, "End", 90);
  H(c, start, ch); H(c, ch, d1); H(c, d1, d2, "N"); H(c, d2, d3, "N"); H(c, d3, end1, "N");
  // log in
  const inp = c.proc(440, 195, "Choose Student, Faculty or Admin; input BISU email and password (or Continue with Google)", 230);
  V(c, d1, inp, "Y");
  const d4 = c.dec(440, 310, "Account correct and active?", 140, 92);
  V(c, inp, d4);
  const retry = c.proc(230, 310, "Retry log in", 120);
  c.line([d4.left, retry.right], "N");
  c.line([retry.top, [230, 195], inp.left]);
  const ds = c.dec(440, 430, "role==Student", 130), df = c.dec(440, 540, "role==Faculty", 130), da = c.dec(440, 650, "role==Admin", 130);
  V(c, d4, ds, "Y"); V(c, ds, df, "N"); V(c, df, da, "N");
  const A = c.off(260, 430, "A", "right"), B = c.off(260, 540, "B", "right"), C = c.off(260, 650, "C", "right");
  c.line([ds.left, A.right], "Y"); c.line([df.left, B.right], "Y"); c.line([da.left, C.right], "Y");
  const end2 = c.term(440, 750, "End");
  V(c, da, end2, "N");
  // sign up
  const s1 = c.proc(700, 195, "Input BISU email (@bisu.edu.ph)", 200);
  V(c, d2, s1, "Y");
  const s2 = c.proc(700, 278, "Prove the email: Continue with Google, or a one-time code sent by email (also shown to the instructor or admin)", 230);
  V(c, s1, s2);
  const d7 = c.dec(700, 395, "Email proven?", 120);
  V(c, s2, d7);
  const again = c.proc(890, 395, "Send a new code", 120);
  c.line([d7.right, again.left], "N");
  c.line([again.top, [890, 278], s2.right]);
  const s3 = c.proc(700, 505, "Input name, student ID, program and password; agree to the Terms and Data Privacy notice", 220);
  V(c, d7, s3, "Y");
  const s4 = c.proc(700, 600, "Create the student account", 200);
  V(c, s3, s4);
  const db = c.db(700, 690);
  V(c, s4, db);
  c.line([s4.left, [570, 600], [570, 195], inp.right]);
  c.add(`<text x="576" y="400" font-size="12">Log in</text>`);
  // forgot password
  const f1 = c.proc(1060, 195, "Input BISU email", 170);
  V(c, d3, f1, "Y");
  const f2 = c.proc(1060, 278, "Send a reset code by email (also shown to the instructor or admin)", 200);
  V(c, f1, f2);
  const f3 = c.proc(1060, 395, "Input the code and a new password", 180);
  V(c, f2, f3);
  const f4 = c.proc(1060, 485, "Save the new password", 180);
  V(c, f3, f4);
  c.line([f4.bottom, [1060, 760], [570, 760], [570, 612]]);
  return c;
}

/* ---------------- Figure 2: Student ---------------- */
function student() {
  const c = new Chart(1290, 700);
  const A = c.off(60, 70, "A", "right");
  const ch = c.io(300, 70, ["Choice", "1. Ask a question", "2. Summary, Quiz, Flashcards", "3. Read a module", "4. Join a class", "5. Saved chats", "6. Settings"], 260, 132);
  H(c, A, ch);
  const xs = [100, 290, 480, 680, 880, 1060], d = xs.map((x, i) => c.dec(x, 240, `choice==${i + 1}`, 110, 76));
  c.line([ch.bottom, [300, 165], [100, 165], d[0].top]);
  for (let i = 0; i < 5; i++) H(c, d[i], d[i + 1], "N");
  const end = c.term(1220, 240, "End", 90);
  H(c, d[5], end, "N");
  // 1. ask -> Figure 3
  const A1 = c.off(100, 340, "A1");
  V(c, d[0], A1, "Y");
  // 2. study tools
  const t1 = c.proc(290, 340, "Choose a course, its modules and a study tool", 150);
  V(c, d[1], t1, "Y");
  const t2 = c.dec(290, 445, "Already made?", 120);
  V(c, t1, t2);
  const t3 = c.proc(100, 445, "Local AI makes it from the module and keeps it", 150);
  c.line([t2.left, t3.right], "N");
  const t4 = c.disp(290, 560, "Show the summary, quiz or flashcards", 180);
  V(c, t2, t4, "Y");
  c.line([t3.bottom, [100, 560], t4.left]);
  // 3. read a module
  const r1 = c.disp(480, 345, "Open a course and read a module; a source [1] opens with its passage highlighted", 170);
  V(c, d[2], r1, "Y");
  // 4. join a class
  const j1 = c.proc(680, 340, "Input the join code from the teacher", 150);
  V(c, d[3], j1, "Y");
  const j2 = c.dec(680, 455, "Code valid and joining open?", 140, 90);
  V(c, j1, j2);
  const j4 = c.proc(880, 455, "Show: check the code with your teacher", 150);
  c.line([j2.right, j4.left], "N");
  const j3 = c.proc(680, 570, "Join the section; the course appears", 150);
  V(c, j2, j3, "Y");
  const db1 = c.db(680, 655);
  V(c, j3, db1);
  // 5. saved chats, 6. settings
  const h1 = c.proc(880, 340, "View, continue, rename or delete saved chats", 150);
  V(c, d[4], h1, "Y");
  const st = c.proc(1060, 345, "Change password or theme; download my data or delete my chats", 160);
  V(c, d[5], st, "Y");
  const db2 = c.db(1060, 455);
  V(c, st, db2);
  return c;
}

/* ---------------- Figure 3: Answering a question (decision) ---------------- */
function answer() {
  const c = new Chart(1000, 990);
  const A1 = c.off(80, 60, "A1", "right");
  const q = c.io(330, 60, ["Input question"], 190);
  H(c, A1, q);
  const dst = c.dec(330, 165, "Small talk?", 120);
  V(c, q, dst);
  const reply = c.proc(110, 165, "Short friendly reply (no module search)", 140);
  c.line([dst.left, reply.right], "Y");
  const s = c.proc(330, 280, "Search the modules: keywords (BM25) + meaning (embeddings), merged by Reciprocal Rank Fusion", 260);
  V(c, dst, s, "N");
  const dm = c.dec(330, 410, "Passages match the admin's match level?", 160, 100);
  V(c, s, dm);
  const queue = c.proc(330, 530, "Wait in the queue (one question at a time on the GPU)", 230);
  V(c, dm, queue, "Y");
  const gen = c.proc(330, 618, "Local AI (gemma3:4b) writes the answer from the passages", 230);
  V(c, queue, gen);
  const show = c.disp(330, 715, "Show the answer with its sources [1]", 230);
  V(c, gen, show);
  const dr = c.dec(330, 830, "Student rates the answer?", 150, 92);
  V(c, show, dr);
  const end = c.term(330, 940, "End");
  V(c, dr, end, "N");
  c.line([reply.bottom, [110, 530], queue.left]);
  // not in the modules
  const dg = c.dec(600, 410, "General answers allowed?", 140, 92);
  c.line([dm.right, dg.left], "N");
  const ga = c.proc(600, 530, "Local AI gives a general answer, labeled \"not from your modules\" (also waits in the queue)", 190);
  V(c, dg, ga, "Y");
  const nm = c.proc(845, 410, "Say: not in your modules", 150);
  c.line([dg.right, nm.left], "N");
  const gap = c.proc(845, 530, "Counted as a content gap in the teacher's Insights", 160);
  V(c, nm, gap); H(c, ga, gap);
  const db1 = c.db(845, 630);
  V(c, gap, db1);
  c.line([ga.bottom, [600, 715], show.right]);
  const rate = c.proc(600, 830, "Save the rating (helpful or not helpful)", 180);
  c.line([dr.right, rate.left], "Y");
  const db2 = c.db(845, 830);
  H(c, rate, db2);
  return c;
}

/* ---------------- Figure 4: Faculty ---------------- */
function faculty() {
  const c = new Chart(1000, 720);
  const B = c.off(60, 70, "B", "right");
  const ch = c.io(290, 70, ["Choice", "1. New course", "2. Open a course", "3. Insights (all courses)", "4. Settings"], 240, 104);
  H(c, B, ch);
  const xs = [120, 340, 560, 760], d = xs.map((x, i) => c.dec(x, 235, `choice==${i + 1}`, 110, 76));
  c.line([ch.bottom, [290, 160], [120, 160], d[0].top]);
  for (let i = 0; i < 3; i++) H(c, d[i], d[i + 1], "N");
  const end = c.term(905, 235, "End", 90);
  H(c, d[3], end, "N");
  // 1. new course
  const n1 = c.proc(120, 345, "Input subject code, name, college, program, year level, semester and school year", 190);
  V(c, d[0], n1, "Y");
  const n2 = c.dec(120, 460, "Details complete?", 130, 84);
  V(c, n1, n2);
  const miss = c.proc(300, 460, "Show what is missing", 120);
  c.line([n2.right, miss.left], "N");
  c.line([miss.top, [300, 345], n1.right]);
  const n3 = c.proc(120, 570, "Create the course; the teacher becomes its instructor", 190);
  V(c, n2, n3, "Y");
  const db1 = c.db(120, 660);
  V(c, n3, db1);
  // 2. open a course -> Figure 5
  const B2 = c.off(340, 335, "B2");
  V(c, d[1], B2, "Y");
  // 3. insights, 4. settings
  const ins = c.disp(560, 345, "Questions per day, top topics, content gaps and ratings", 190);
  V(c, d[2], ins, "Y");
  const set = c.proc(760, 345, "Profile, photo, appearance and password", 160);
  V(c, d[3], set, "Y");
  return c;
}

/* ---------------- Figure 5: Faculty, inside a course ---------------- */
function course() {
  const c = new Chart(1500, 900);
  const B2 = c.off(60, 70, "B2", "right");
  const ch = c.io(310, 70, ["Choice", "1. Materials", "2. Google Classroom", "3. Students (sections)", "4. Insights", "5. Test chat", "6. Course details"], 240, 132);
  H(c, B2, ch);
  const xs = [130, 480, 720, 910, 1080, 1250], d = xs.map((x, i) => c.dec(x, 245, `choice==${i + 1}`, 110, 76));
  c.line([ch.bottom, [310, 170], [130, 170], d[0].top]);
  for (let i = 0; i < 5; i++) H(c, d[i], d[i + 1], "N");
  const end = c.term(1405, 245, "End", 80);
  H(c, d[5], end, "N");
  // 1. materials
  const m1 = c.proc(130, 355, "Upload a PDF, PPTX, DOCX or text file to a module", 170);
  V(c, d[0], m1, "Y");
  const m2 = c.dec(130, 465, "Text extracted?", 120);
  V(c, m1, m2);
  const fail = c.proc(290, 465, "Mark failed (e.g., scanned PDF)", 110);
  c.line([m2.right, fail.left], "N");
  const m4 = c.dec(130, 580, "Publish the module?", 130, 84);
  V(c, m2, m4, "Y");
  const hide = c.proc(290, 580, "Keep it hidden from students", 110);
  c.line([m4.right, hide.left], "N");
  const m5 = c.proc(130, 695, "Add to the knowledge base; the AI reloads", 170);
  V(c, m4, m5, "Y");
  const db1 = c.db(130, 790);
  V(c, m5, db1);
  // 2. Google Classroom
  const g1 = c.proc(480, 355, "Connect the BISU Google account and link a Classroom class", 180);
  V(c, d[1], g1, "Y");
  const g2 = c.proc(480, 450, "Sync Materials whenever the server is online (every 30 min)", 180);
  V(c, g1, g2);
  const g3 = c.proc(480, 540, "New Materials are saved as drafts (not assignments or announcements)", 180);
  V(c, g2, g3);
  const g4 = c.dec(480, 650, "Publish the draft?", 130, 84);
  V(c, g3, g4);
  const skip = c.proc(640, 650, "Skip it", 80);
  c.line([g4.right, skip.left], "N");
  const g5 = c.proc(480, 760, "Add it to the chosen module", 170);
  V(c, g4, g5, "Y");
  c.line([g5.left, [300, 760], [300, 790], db1.right]);
  // 3. students (sections)
  const s1 = c.proc(720, 355, "Add a section (e.g., BSIT 3A)", 160);
  V(c, d[2], s1, "Y");
  const s2 = c.proc(720, 445, "A join code is made; share it with the class", 160);
  V(c, s1, s2);
  const s3 = c.proc(720, 540, "Open or close joining, make a new code, or remove a student", 160);
  V(c, s2, s3);
  const db2 = c.db(720, 735);
  V(c, s3, db2);
  // 4. insights, 5. test chat
  const ins = c.disp(910, 355, "Course questions, content gaps and ratings", 160);
  V(c, d[3], ins, "Y");
  const tc = c.proc(1080, 355, "Ask a test question; see the answer and its sources", 150);
  V(c, d[4], tc, "Y");
  // 6. course details
  const cd1 = c.proc(1250, 355, "Edit the course details (its ID stays the same)", 150);
  V(c, d[5], cd1, "Y");
  const cd2 = c.dec(1250, 470, "Delete it and it has no students?", 150, 96);
  V(c, cd1, cd2);
  const cd3 = c.proc(1250, 590, "Delete the course", 150);
  V(c, cd2, cd3, "Y");
  const cd4 = c.proc(1420, 470, "Keep it: remove the students first, or ask the admin", 130);
  c.line([cd2.right, cd4.left], "N");
  const db3 = c.db(1250, 680);
  V(c, cd3, db3);
  return c;
}

/* ---------------- Figure 6: Admin ---------------- */
function admin() {
  const c = new Chart(1110, 740);
  const C = c.off(60, 70, "C", "right");
  const ch = c.io(290, 70, ["Choice", "1. Users", "2. Courses", "3. AI settings", "4. Privacy", "5. Analytics"], 210, 118);
  H(c, C, ch);
  const xs = [120, 320, 530, 740, 920], d = xs.map((x, i) => c.dec(x, 245, `choice==${i + 1}`, 110, 76));
  c.line([ch.bottom, [290, 170], [120, 170], d[0].top]);
  for (let i = 0; i < 4; i++) H(c, d[i], d[i + 1], "N");
  const end = c.term(1055, 245, "End", 80);
  H(c, d[4], end, "N");
  const u = c.proc(120, 355, "Add, edit, deactivate or delete accounts; reset passwords; see sign-up codes", 170);
  V(c, d[0], u, "Y");
  const co = c.proc(320, 355, "Create, edit, reassign or delete any course", 170);
  V(c, d[1], co, "Y");
  const a1 = c.proc(530, 355, "Set the match level and general answers", 170);
  V(c, d[2], a1, "Y");
  const a2 = c.proc(530, 445, "Preview with a test question (real search)", 170);
  V(c, a1, a2);
  const a3 = c.dec(530, 555, "Save the settings?", 130, 84);
  V(c, a2, a3);
  const disc = c.proc(700, 555, "Keep the old settings", 120);
  c.line([a3.right, disc.left], "N");
  const a4 = c.proc(530, 665, "Used for every student's answer", 170);
  V(c, a3, a4, "Y");
  const p = c.proc(740, 355, "View the audit log (students download or delete their own data)", 170);
  V(c, d[3], p, "Y");
  const an = c.disp(920, 355, "Campus-wide totals; no tracking of individual students", 180);
  V(c, d[4], an, "Y");
  const db1 = c.db(320, 555, "Database");
  V(c, co, db1);
  c.line([u.bottom, [120, 555], db1.left]);
  c.line([a4.left, [320, 665], db1.bottom]);
  c.add(`<text x="210" y="700" font-size="12">(every change is written to the audit log)</text>`);
  return c;
}

/* ---------------- write SVG + PNG ---------------- */
const charts = [
  ["1-login-and-sign-up", "Log in and Sign up Flowchart", main],
  ["2-student", "Student Flowchart", student],
  ["3-answering-a-question", "Answering a Question (Decision) Flowchart", answer],
  ["4-faculty", "Faculty Flowchart", faculty],
  ["5-faculty-course", "Faculty Course Flowchart", course],
  ["6-admin", "Admin Flowchart", admin]
];
fs.mkdirSync(OUT, { recursive: true });
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((b) => fs.existsSync(b));
for (const [file, title, make] of charts) {
  const c = make(), svgFile = path.join(OUT, file + ".svg"), pngFile = path.join(OUT, file + ".png");
  fs.writeFileSync(svgFile, c.svg(title));
  if (!BROWSER) { console.log(`${file}.svg (no Chrome/Edge for the PNG)`); continue; }
  const html = path.join(OUT, ".render.html");
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#fff">${c.svg(title)}</body></html>`);
  spawnSync(BROWSER, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", `--window-size=${c.w},${c.h}`,
    `--screenshot=${pngFile}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
  fs.rmSync(html, { force: true });
  console.log(`${file}: ${title}, ${c.w}x${c.h}`);
}
