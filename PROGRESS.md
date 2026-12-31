# LearnLink progress

What is done, what is next, and what is still open. Updated at the end of each work session.
For the details of each change (files, setup steps), see `CHANGES.md`. For every file, see `FILES.md`.

Last updated: **Dec 31, 2026**

**Where we stopped (Dec 31):** teachers create their own courses, with course details. "Continue with Google" works on the
server PC. Students can be moved between sections, and teachers can remove AI-made quiz questions. The whole
system got a design polish. Linking each section to its own Classroom class comes last (decided Dec 31). The paper is at
Chapter 1, so no user tests yet.

**The core idea (Dec 31):** students are the users. Teachers only post modules in Google Classroom; LearnLink picks them up
and answers from them, also when the internet is down. Proposed next, not decided yet: new Classroom Materials publish by
themselves (now they wait as drafts for the teacher), then the class per section.

## Road to a finished system (checklist made Dec 2)

Everything that must be true before LearnLink is "finished": real teachers and students use it for a semester, with
nothing faked or missing. The demo already works; this list is what real use needs. Order = suggested build order.
(The paper is at Chapter 1, so testing comes at the end, after the build.)

### A. Features to build
- [x] **Sections** (done Dec 17). Decided: a course = one teacher's modules; its sections (3A, 3B…) share them. Another
  teacher of the same subject gets their own course.
- [x] **Enrollment with join codes** (done Dec 17). Students see only the courses they are in; year level never decides it.
- [x] **Move a student between sections** (done Dec 31): admin any, teachers within their own sections, each move in the
  audit log.
- [ ] **Classroom per section (do this last, decided Dec 31):** now one Classroom class per course. Link each section to its own class and fill its list.
- [x] **Teachers create their own courses, with course details** (done Dec 31): subject code, program, year level, semester,
  school year. Two teachers of one subject each get their own course (ids `it-313`, `it-313-2`).
- [ ] Fill in the details of the 7 courses from before this (subject code and semester are still blank).
- [x] **Teacher review of quizzes / summaries / flashcards** (done Dec 31): the Study tools tab. Teachers can remove items
  and put them back, not edit them or ask for new ones.
- [ ] **Teachers go through the quizzes** of the demo courses in Study tools before the demo.
- [ ] **Scanned PDFs (OCR),** running locally. Now scans are marked failed and can't be used.
- Dropped Dec 31: a faculty view of unanswered questions. Teachers hardly use LearnLink; they only post in Classroom.
- [x] **AI settings saved on the server** (done Dec 2, see B).
- [ ] **Force a password change on first login** for accounts the admin makes.
- [ ] **Semesters:** start a new term, archive old courses and chats.

### B. Things that looked done but were not: all fixed Dec 2
- [x] **AI settings → Save** is real: match level + general answers are saved in MySQL (`settings` table,
  `api/settings.php`), used by the server for every student's answer, and written to the audit log. "Try a question"
  now runs the real module search (`/api/ai/preview`) instead of made-up scores, and the page says whether the
  settings on screen are saved yet.
- [x] Courses → Add/Remove section and Archive/Restore were already hidden on the live page (only in `?demo`);
  the last leftovers are gone too: the "Archived" status filter, the "Most sections" sort, "sections" in the search box.
  (Sections and archiving come with A: Sections and Semesters.)
- [x] No developer hints in messages: `login.js`, `student-signup.js` (students) and the faculty Classroom tab
  (was "add a Google client ID to the .env file"; now "Ask the LearnLink admin to turn it on").

### C. Setup on the real campus server
- [x] **Google Classroom connected** (Dec 9): keys in `.env`, one test class linked to `javatest`, one file published.
- [x] **"Continue with Google" on the server PC** (done Dec 31): real sign-in with a BISU account works.
- [ ] **"Continue with Google" on phones and other PCs:** needs an https address for the server (see HTTPS below).
- [ ] **Classroom class list:** the test class has 0 students, so the class list is untested with real students.
- [x] **Email (SMTP)** (checked Dec 31): reset codes arrive by email, but often in Spam. The pages say to check there
  (they also show for the teacher/admin).
- [ ] **MySQL root has no password:** set one on the campus server (and `DB_PASS` in `.env`).
- [ ] **Run on the campus server,** not a laptop: start on boot (Laragon, Ollama, `npm start`), a fixed address
  students can open, GPU checked.
- [ ] **Nightly backups** of MySQL and `modules/` + `storage/uploads/`, and a written restore step.
- [ ] **HTTPS on campus Wi-Fi** (passwords now travel as plain HTTP on the network).
- [ ] Speed meter on the student page tests public CDNs; point it at the campus server.
- [ ] Delete unused Ollama models (see "Small fixes waiting").

### D. Polish and upkeep
- [ ] **Faculty and admin screens pass** (the student app got one Nov 21). Dec 31: their home pages got the new greeting; the
  inside pages are still as before.
- [ ] **Clean up the faculty and admin code** like the student app (old sample-data functions replaced later in
  the same file; `admin.js` still has sample lists).
- [ ] `/ui-check` covers only the student app; add faculty and admin.

### E. Real data
- [ ] Real modules from the teachers for every course used (IT 313: modules 1-4 are placeholder text, module 5 is
  the wrong file, a student's IT 323 activity). Checked Dec 17: 24 of the 26 modules are only 350-950 characters.
- [ ] Assign teachers: GE PPC, Information Assurance, Prof Elec 2 and Research Methods have none.
- [ ] Real teacher and student accounts (via Classroom class lists or the admin).

### F. Then test (Chapter 4-5 material)
- [ ] Pilot with 1-2 real classes for a few weeks. Watch the queue: one GPU answers one question at a time.
- [ ] SUS usability survey, accuracy check (~30 questions graded by a teacher), answer-time log
  (`logs/queries.jsonl`).
- [ ] Fix what the pilot finds.

## Goal right now: a demo that works (mentor feedback, Nov 20)

The system must be **shown working** at the defense, with friendlier screens and faster answers.
Stay on the current stack (HTML/CSS/JS + Node `server.js` + PHP/MySQL on Laragon + Ollama). No rewrite before the defense.
Pitch: teacher-controlled answers with sources, hosted on campus, no cost. Say "local-first", not "fully offline"
(the Classroom sync needs internet).

## Next, in order

1. [x] **Real Summary, Quiz and Flashcards, done Nov 27:** made by the AI from each module, kept, and made ahead
   of time in the background. Teachers can remove bad questions since Dec 31.
2. [x] **Clickable citations, done Nov 27:** clicking [1] opens the module and highlights the passage the answer came from.
3. [ ] **Demo content and prep:**
   - [ ] real modules for 2 or 3 demo courses (IT 313 is placeholder text, and its module 5 is the wrong file)
   - [x] a pre-flight check (`node tools/preflight.js`, `/preflight`)
   - [x] a written demo script, done Dec 2: `DEMO-GUIDE.md`; plus two showcase videos
4. [x] **Screens (student app), done Nov 21:** loading placeholders, plain errors, suggestions, first-login tour,
   phone fixes. Still open: the same pass for the faculty and admin pages (they only got the loading placeholder).

### Known limits of the study tools

- **The right quiz answer is often the longest option** (about half the time; a fair 4-option quiz would be 25%).
  The prompt asks for options of the same length, but the 4B model only partly follows it.
- **Some questions are a little off.** Example seen in testing: "What is the purpose of hashing?" with the right
  answer "protect data from unauthorized disclosure and modification" (the module only says integrity). A teacher
  should look through the quizzes before students rely on them: course → Study tools → Remove.
- Long modules: only about 9,000 characters (spread over the whole module) are given to the model, so very long
  uploads are summarized from a sample of their paragraphs.

### Small fixes waiting

- [ ] **Delete unused Ollama models** if the space is needed (about 30 GB: the uncensored/abliterated ones, `nova`,
  `qwen2.5-coder`, `phi`, old `qwen`, `llama3.2`). Keep `gemma3:4b` and `nomic-embed-text` (and `llama3.1:8b` /
  `qwen3.5:4b` only for re-testing). Never use uncensored models here. Command: `ollama rm <name>`.

### Optional, if there is time

- [ ] **Usability test (SUS)** with a few students, and an **accuracy check** of about 30 questions checked by a
  teacher. Both give numbers for the paper. `tools/compare-models.js` already does the asking part.
- [ ] Tune the relevance gates in `retrieval.js` on real BISU questions.

### Later

The old "later" list (sections, semesters, AI settings on the server, first-login password change, join codes, OCR,
speed meter) moved into "Road to a finished system" above: all of it is needed for a finished system.

## Done

### Dec 31, 2026
- **Design polish of the whole system:** home page with the robot, course tools in one row, a banner in the course's colour,
  ticked summaries with key-term cards, a stack of flashcards, new settings, sign-up and module reader; icons and study
  tools on the landing page; the same greeting for teachers and admin. Checked in light and dark, desktop and phone:
  `/ui-check` 0 failed and 0 errors.
- **The font no longer needs internet:** it came from Google, so pages looked plainer when the internet was down.
- **Fixed on the way:** on phones the Sources sheet covered the module it opened; file links were unreadable in dark mode; the
  landing page said quizzes and password change were "not live yet".
- **Teachers create their own courses** like Google Classroom classes, with course details; the admin can still manage
  every course. Tested on a separate copy: 21 of 21 checks (teacher and admin forms, who may edit or delete, joining).
- **"Continue with Google" works:** one address was missing in Google Cloud. Confirmed with a real BISU account; with a
  stand-in for Google, all 10 outcomes work (student, teacher, new student, Gmail, disabled account, cancelled...).
- **Teachers review the AI-made quizzes, flashcards and summaries** in the new Study tools tab and remove wrong ones;
  students stop getting them at once. Tested on a separate copy: 17 of 17 checks, plus all 518 items made so far.
  Database backup from before: `C:/laragon/backups/learnlink-2026-12-31-before-study-review.sql`.
- **Move a student to another section:** teachers with **Move** on the Students tab, the admin in Edit user → Classes.
  Tested on a separate copy: 19 of 19 checks (who may move whom, both pages, audit log).
- **For the paper:** flowcharts (`docs/flowcharts/`), Gantt chart (`docs/gantt/`); a progress video script.
- **Status check:** `/preflight` ready (only warning: IT 313 placeholders), `/ui-check` 0 failed and 0 errors.

### Dec 17, 2026
- **Sections and join codes** (see `CHANGES.md`). Checked on a separate copy: 33 of 33 access checks, `/ui-check` 0 failed and
  0 errors, teacher and admin pages clicked through. Database backup from before: `C:/laragon/backups/`.
- **Status check:** 17 / 17 test answers (1.9 s average), `/ui-check` 0 failed and 0 errors. Not tested: login, uploads,
  faculty and admin pages, email.
- **Search no longer gets stuck on keywords only:** the server retries every minute, and Ollama may start after it.
- **`tools/compare-models.js` works again** (it didn't copy `study.js`).

### Dec 2, 2026
- **`DEMO-GUIDE.md`** for the mentor meeting: what to start, which account for each side, what to click and say,
  quick fixes.
- **Demo accounts** now use the BISU email format: student `bal_230418@bisu.edu.ph`, faculty `bal_119052@bisu.edu.ph`
  (were `claude.preview` / `claude.teacher`); passwords reset (not written in the repo).
- **Showcase videos** (in `logs/showcase/`, not committed): `tools/showcase-video.mjs` makes a 1-minute 1080p promo
  with music (stage in `tools/showcase-stage.html`), `tools/showcase-simple.mjs` a plain captioned screen recording.
  Both drive the real system.
- **Full gap check** for a finished system: the checklist at the top of this file.
- **Checklist B done:** real AI settings (saved, used for every answer, audited) with a real preview; no fake course
  filters; no developer hints in messages. Checked end to end: saving "Very strict + general off" made a student's
  off-topic question get "Not in your modules"; settings put back to Balanced + on. `/ui-check`: 0 failed, 0 errors.

### Nov 27, 2026
- **Real Summary, Quiz and Flashcards** (`study.js`, `/api/study`, `student-study.js`): made by `gemma3:4b` from
  each module's own text, in a fixed JSON shape, checked and cleaned, kept in `.cache/study.json` and made in the
  background while the GPU is idle. All 24 modules: 72 of 72 made, about 6 s each (slowest 8.7 s), none cut off.
  Two model quirks fixed on the way: gemma repeated a closing quote until it ran out of tokens (double quotes are
  now not allowed inside the JSON strings), and it put "A. / B." letters in front of quiz options.
- **Clickable citations:** tapping [1] opens the Sources panel on that source (as before); its "Open module" opens that exact module (the server now sends `courseId` and the
  module number with each source), highlights the paragraph(s) the answer used and scrolls to it.
  Older saved chats find the module by title; if it can't be found, no Open module button.
  Checked offline: all 52 module chunks match a paragraph in the viewer.
- **Module viewer:** keeps its scroll position across redraws; a "## heading" with text right under it no longer
  shows the whole block as a heading.
- **Module viewer slides in and out** (from the right on desktop, from the bottom on phones) instead of popping in
  with the whole page replaying its entrance.
- **Student app code cleaned up** (2,039 → 1,844 lines, same behaviour): readable names everywhere (`S.sourcesOpen`
  instead of `S.pn`, courses as objects instead of arrays), every file starts with what it does, `student-core.js`
  explains how the parts fit and every state field. The three layers of `ask()` patching each other are now one
  `ask()` that calls `askLive()` or `askDemo()`. All sample data and canned answers moved to the new
  `student-demo.js`. Each course-space tab has its own function, ready for the real Summary / Quiz / Flashcards.
  Removed code that never ran: the network popup with speed charts and its "Presentation demo" simulator (no button
  opened it), the profile menu, web-search sample answers, an older non-streaming answer path.
  Checked with a scripted click-through (91 steps: chat, sources, viewer, saved chats, ratings, errors, course space,
  settings, demo mode, sign-up) before and after: same screens.

### Nov 21, 2026
- **Smoother on phones:** no more page "reload" flash, Sources and the menu slide in and out, and the chat keeps
  its scroll position (found while testing on a real phone over Wi-Fi).
- **Screens pass (student app):** no blank screens while loading, plain error messages with a retry button,
  better home suggestions plus follow-ups under each answer, a first-login tour, Sources panel no longer covers
  answers on phones. Checked at phone and desktop width, logged in, dark and light.
- **Small fixes:** modules are embedded before the model loads (no more keyword-only search after a bad start);
  filler openers and `*markdown*` removed from answers (also while streaming); login check remembered 2 min (was 30 s);
  the old 6-step sign-up and fake login screen removed (`student-signup.js` 380 → 231 lines).
- **Model is now `gemma3:4b`** (was `llama3.1:8b`). Tested 3 models on 17 questions across all courses, including
  Filipino/Taglish, follow-ups and questions that are not in the modules:

  | Model | Avg full answer | Slowest | Fits the 6 GB GPU | Factual mistakes |
  |---|---|---|---|---|
  | `gemma3:4b` | 2.0 s | 3.9 s | yes (2.9 GB) | fewest |
  | `qwen3.5:4b` | 3.2 s | 13.8 s | yes (3.1 GB) | most |
  | `llama3.1:8b` | 5.9 s | 15.3 s | no, part ran on the CPU | some |

- **New `tools/compare-models.js`:** reruns that test on any models. Reports go to `logs/model-compare/`.
- **Tighter prompt for gemma:** no "Great question!" openers, [1] after the fact, Filipino/Taglish answers, no
  markdown, no made-up personal stories, check the math. Result: 17 / 17 automatic checks.
- **New `prompts.js`:** the prompt texts moved out of `server.js`.
- **Small talk:** "hi kumusta ka", "hello po", "thanks po" now get a short reply instead of a general answer.
- **`student.js` (2,192 lines) split into 9 files** (`student-core.js` … `student-start.js`); 10 old duplicate
  functions that never ran were removed. Pushed to GitHub.
- Ollama updated (0.9.2 → 0.40.16); `gemma3:4b`, `qwen3.5:4b` and `nomic-embed-text` pulled.

### Nov 20, 2026: speed
- Model loaded at start-up and kept in memory for 4 h (`KEEP_ALIVE`); shorter longest answer (`NUM_PREDICT` 300).
- `.env` comments were being read as part of the value (so `TEMPERATURE` was ignored): fixed.
- Students see their place in line ("1 question ahead of yours…") and a **Stop** button.
- Pages, scripts and styles sent gzipped with caching (`student.js` 101 KB → 31 KB).
- New timing `firstTokenMs` in `logs/queries.jsonl`.

### Nov 12, 2026
- **Design pass:** BISU blue + gold theme (`theme.css`, light and dark), calmer faculty/admin dashboards, login photo panel.
- **Classroom sync reads Materials only** (not assignments or announcements).
- **No fake data:** apps opened directly go to the login page; sample data only with `?demo`, with a DEMO label.
- Faculty **Test chat uses the real AI**; enrollment/join screens hidden (they never existed on the server).
- Cleanup for GitHub: `FILES.md`, `.gitignore`, first commits.

### Nov 9, 2026
- Forgot password (code by email or read out by the teacher/admin), change password in Settings, admin password reset.
- Sign-up and reset codes appear instantly on the admin and faculty pages.
- Faculty Settings page; faculty page shows real data only.

### Nov 3, 2026
- **Real accounts:** 2-step student sign-up (Google or a code, then details), one login for everyone,
  class lists from Classroom decide which courses a student gets answers from, sign-up codes by email.

### Nov 2, 2026
- **Google Classroom sync** works for real (connect, link a class, drafts, publish, sync every 30 min).
- **Faculty Insights** from real data, **admin page** on the database (users, courses, audit log).
- **Download / delete my data** (RA 10173).

### Oct 28, 2026
- Proposal screens: landing page, Classroom tab preview, Appearance setting.

## Open questions

- **Demo / defense date?** Decides whether Summary/Quiz/Flashcards get built or hidden.
- Which 2 or 3 courses will be shown in the demo, and who provides their real modules?

## Not committed yet

As of Dec 31: the design polish.
