# LearnLink demo guide (mentor showcase)

How to run the demo: what to start, which account to use for each side, and what to click.
Fill in the passwords below before the demo (see "Set the passwords").

## 1. Before the demo (about 10 minutes early)

1. Plug in the laptop and connect to the Wi-Fi you'll demo on.
2. Start **Laragon** and press **Start All** (Apache + MySQL).
3. Make sure **Ollama** is running (tray icon, or `ollama serve`).
4. In the project folder run `npm start`. Leave this window open the whole time.
5. In a second window run `node tools/preflight.js`. It checks everything, loads the AI model so the first answer is
   fast, and prints the address to open on a phone.
6. Open **http://localhost:3000** in the browser. Log out of any old session first.

Tip: use a normal window for one account and an **Incognito/private window** for another, so you can switch sides
without logging out each time.

## 2. Accounts to use

All sides log in at **http://localhost:3000/login.html**. The page opens the right app for the account's role.

| Side | Email | Password | What it opens |
| --- | --- | --- | --- |
| Student | `bal_230418@bisu.edu.ph` | `__________` | Student app: chat, courses, Summary / Quiz / Flashcards |
| Faculty | `bal_119052@bisu.edu.ph` (teaches **IT 313**) | `__________` | Faculty app: courses, modules, uploads, Classroom, Insights |
| Admin | `admin@bisu.edu.ph` | `__________` | Admin app: overview, users, courses, analytics, audit log |

Backups if one of these acts up: student `real@bisu.edu.ph`, faculty `bal_114721@bisu.edu.ph` (Rex Gomer, teaches
GE Ethics), admin `claude.admin@bisu.edu.ph`.

### Set the passwords

Passwords are stored encrypted, so they can't be read back. To give an account a fresh password, run this in the
project folder (Laragon's PHP), then write the printed password in the table above:

```
php database/reset_password.php bal_230418@bisu.edu.ph
php database/reset_password.php bal_119052@bisu.edu.ph
php database/reset_admin.php
```

(If `php` isn't found in Git Bash, use the Laragon terminal, or `C:\laragon\bin\php\php-8.3.30-Win32-vs16-x64\php.exe`.)
Log in once with each account tonight to be sure.

### No-login fallback

If MySQL or login fails during the demo, the student app has sample data:
**http://localhost:3000/apps/student.html?demo** (shows a DEMO label; answers are canned, not from the AI).

## 3. Student side (the main part, show this first)

Log in as the student.

1. **Ask a question in chat.** Good ones that the modules cover:
   - "What is the CIA triad?" (Information Assurance)
   - "What is the difference between flexbox and grid?" (Prof Elec 2)
   - "What are the main moral theories?" (GE Ethics)
   - "What is research methodology?" (Research Methods)
2. Point out: the answer **streams in**, and has **numbered sources** like [1].
3. **Click a [1] citation**, then **Open module**: the module opens and the exact paragraph the answer came from is
   highlighted. This is the main point: answers come from the teacher's modules, not the internet.
4. Ask something the modules don't cover (e.g. "Who won the NBA finals?") to show it says so instead of making it up.
5. Open a **course** (e.g. Information Assurance) and show the tabs: **Ask**, **Summary**, **Quiz**, **Flashcards**.
   These are made by the AI from each module ahead of time, so they open instantly.
6. **Chat history** in the sidebar, rate an answer (helpful / not helpful), and **Settings** (dark mode, download /
   delete my data for the Data Privacy Act).
7. Optional: open the phone address from preflight on a phone on the same Wi-Fi to show it works on mobile.

## 4. Faculty side

Log in as the faculty account (incognito window).

1. **Home**: courses taught, and the "Students signing up" card (sign-up codes show here).
2. **Courses → IT 313 → Modules**: upload a module (PDF, DOCX, PPTX, MD or TXT), then **Publish** it. After
   publishing, students can ask about it right away. Good live demo: upload a small PDF, publish, then ask about it
   from the student window.
3. **Insights**: what students asked, ratings, and poorly rated answers.
4. **Classroom**: connect Google Classroom and import **Materials** (not assignments or announcements) as drafts to
   review and publish. This needs internet; skip it if the Wi-Fi is unreliable and just explain it.

## 5. Admin side

Log in as `admin@bisu.edu.ph`.

1. **Overview**: totals and charts.
2. **Users**: create a faculty account, edit or disable a user, reset a password.
3. **Courses**: assign a teacher to a course.
4. **Analytics** and the **audit log** (who did what).

## 6. Things to say

- "Teacher-controlled answers with sources, hosted on the campus server, no cost per question."
- "Local-first": answers work with no internet. (Don't say "fully offline": Classroom sync and Google sign-in need
  internet.)
- The AI is `gemma3:4b` running on the laptop's GPU through Ollama.

## 7. If something goes wrong

| Problem | Fix |
| --- | --- |
| "Can't reach LearnLink" | The `npm start` window was closed. Run it again. |
| Login fails / no courses | Laragon isn't running. Start All. |
| Answers are very slow or don't come | Ollama isn't running, or the model unloaded. Run `node tools/preflight.js` again. |
| Forgot a password | `php database/reset_password.php <email>` |
| Everything is broken | Use `http://localhost:3000/apps/student.html?demo` and explain with the sample data. |
