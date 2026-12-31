// LearnLink Gantt chart for the paper: the five phases of the Research Procedure, Aug 2026 - Oct 2027.
//
//   node tools/gantt.mjs
//
// Writes docs/gantt/gantt.svg + gantt.png (landscape) and gantt-page.png (turned for a portrait page, top to the left,
// like the original). Needs Chrome or Edge for the PNGs. Edit ROWS below (month numbers: 1 = Aug 2026 ... 15 = Oct 2027).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "docs", "gantt");
const MONTHS = ["August", "September", "October", "November", "December", "January", "February", "March", "April", "May",
  "June", "July", "August", "September", "October"];
const YEAR = (i) => (i < 5 ? "2026" : "2027");

// [activity, first month, last month]; a string alone is a phase heading
const ROWS = [
  "1. Planning",
  ["Choosing the topic and problem", 1, 1],
  ["Initial talks with students and faculty", 1, 2],
  ["Identifying resources (server, GPU, Classroom API)", 2, 2],
  "2. Analysis",
  ["Interviews and document analysis", 2, 3],
  ["Defining the system requirements", 3, 3],
  ["Setting the evaluation criteria", 3, 3],
  ["Writing Chapter 1", 3, 5],
  "3. Design",
  ["System architecture and hybrid retrieval", 3, 4],
  ["Database design", 4, 4],
  ["Interface design (student, faculty, admin)", 4, 5],
  ["System flowcharts", 5, 5],
  "4. Development and Testing",
  ["Student app and AI answers", 4, 5],
  ["Faculty and admin apps", 4, 6],
  ["Courses, sections and join codes", 5, 6],
  ["Google Classroom synchronization", 5, 7],
  ["Remaining features (scanned PDFs, semesters)", 6, 8],
  ["Setup on the campus server", 8, 9],
  ["Functional testing and accuracy evaluation", 8, 9],
  ["Pilot use with selected classes", 9, 10],
  ["Fixes from the pilot", 11, 11],
  "5. Documentation",
  ["Analysis of the evaluation results", 11, 12],
  ["Writing Chapters 2 to 5", 11, 13],
  ["User guides for students and faculty", 12, 13],
  ["Final defense", 14, 14],
  ["Revisions and final paper", 14, 15],
];

const LW = 340, MW = 60, HH = 54, RH = 28, FS = 13;
const W = LW + MW * MONTHS.length, H = HH + RH * ROWS.length;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const p = [];
p.push(`<rect x="0" y="0" width="${W}" height="${H}" style="fill:#fff;stroke:none"/>`);
// header
p.push(`<text x="${LW / 2}" y="${HH / 2}" text-anchor="middle" dominant-baseline="middle" font-weight="bold">ACTIVITIES</text>`);
MONTHS.forEach((m, i) => {
  const x = LW + i * MW + MW / 2;
  p.push(`<text x="${x}" y="${HH / 2 - 8}" text-anchor="middle" dominant-baseline="middle" font-size="11.5">${m}</text>`);
  p.push(`<text x="${x}" y="${HH / 2 + 10}" text-anchor="middle" dominant-baseline="middle" font-size="11.5">${YEAR(i)}</text>`);
});
// rows
ROWS.forEach((r, k) => {
  const y = HH + k * RH;
  if (typeof r === "string") {
    p.push(`<text x="${LW / 2}" y="${y + RH / 2}" text-anchor="middle" dominant-baseline="middle" font-weight="bold">${esc(r)}</text>`);
    return;
  }
  const [label, a, b] = r;
  p.push(`<text x="8" y="${y + RH / 2}" dominant-baseline="middle">${esc(label)}</text>`);
  p.push(`<rect x="${LW + (a - 1) * MW}" y="${y + 3}" width="${(b - a + 1) * MW}" height="${RH - 6}" style="fill:#000;stroke:none"/>`);
});
// grid
for (let k = 0; k <= ROWS.length; k++) p.push(`<line x1="0" x2="${W}" y1="${HH + k * RH}" y2="${HH + k * RH}"/>`);
for (let i = 0; i <= MONTHS.length; i++) p.push(`<line x1="${LW + i * MW}" x2="${LW + i * MW}" y1="0" y2="${H}"/>`);
p.push(`<rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" style="fill:none;stroke:#000;stroke-width:1.5"/>`);
p.push(`<line x1="0" x2="${W}" y1="${HH}" y2="${HH}" style="stroke-width:1.5"/>`);
p.push(`<line x1="${LW}" x2="${LW}" y1="0" y2="${H}" style="stroke-width:1.5"/>`);

const head = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, Helvetica, sans-serif" font-size="${FS}">
<title>LearnLink Gantt Chart</title><style>line{stroke:#000;stroke-width:0.8}text{fill:#000}</style>`;
const land = `${head(W, H)}\n${p.join("\n")}\n</svg>`;
const page = `${head(H, W)}\n<g transform="translate(0,${W}) rotate(-90)">\n${p.join("\n")}\n</g>\n</svg>`;

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "gantt.svg"), land);
const BROWSER = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((b) => fs.existsSync(b));
for (const [name, svg, w, h] of [["gantt.png", land, W, H], ["gantt-page.png", page, H, W]]) {
  if (!BROWSER) { console.log("no Chrome/Edge for the PNGs"); break; }
  const html = path.join(OUT, ".render.html");
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#fff">${svg}</body></html>`);
  spawnSync(BROWSER, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", `--window-size=${w},${h}`,
    `--screenshot=${path.join(OUT, name)}`, "file:///" + html.replace(/\\/g, "/")], { stdio: "ignore" });
  fs.rmSync(html, { force: true });
  console.log(`${name}: ${w}x${h}`);
}
