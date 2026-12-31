/* =====================================================================================================================
   LearnLink student app: the main layout, sidebar, home screen, chat and Sources panel
   ===================================================================================================================== */

// The whole app screen: sidebar + top bar + the current view + overlays (module viewer, dialogs, tour).
function appView() {
  var body = S.view === "home" || S.view === "chat" ? chatView() : S.view === "settings" ? settingsView() :
    S.view === "course" ? courseView() : spaceView();
  var viewerOpen = S.viewer || (S.view === "course" && S.openModule !== null);
  return '<div id="app">' + (S.sidebarOpen ? sidebar() : "") +
    "<main>" + topBar() + networkBanner() + body.main + (body.side || "") + "</main>" +
    (viewerOpen ? moduleViewer() : "") + leaveQuizDialog() + joinDialog() + tourCard() + "</div>"
}

function topBar() {
  return '<div class="top"><div style="display:flex;align-items:center;gap:8px"><button class="g" aria-label="Menu" onclick="toggleSidebar()">' + ic("menu", 22) + "</button>" +
    (S.sidebarOpen && !isPhone() ? "" : botIcon(26) + "<b>LearnLink</b>") + "</div></div>"
}

/* ---------- sidebar ---------- */
// Items carry data-t, their plain name, for tools/ui-check.mjs (their text also holds a module count or a name).
function sidebar() {
  var inCourse = S.view === "course" || S.view === "space";
  var courses = COURSES.length ? COURSES.map(function (c, i) {
    var n = c.modules.length;
    return '<button class="it crs' + (inCourse && S.course === i ? " on" : "") + '" data-t="' + esc(c.name) + '" onclick="openCourse(' + i + ')">' + courseBadge(i, 32) +
      '<span class="crs-t"><span>' + esc(c.name) + "</span><small>" + (n ? n + " module" + (n > 1 ? "s" : "") : "No modules yet") + "</small></span></button>"
  }).join("") : '<p class="sm" style="margin:4px 12px 8px">You’re not in any class yet.</p>';
  var recent = !S.searchOpen && SAVED_CHATS.length ? '<div class="lbl">Recent</div>' + SAVED_CHATS.slice(0, 4).map(function (h) {
    return '<button class="it rc" onclick="openChat(' + (+h.id) + ')">' + ic("chat", 15) + "<span>" + esc(h.title) + "</span></button>"
  }).join("") : "";
  var me = ME.program ? esc(ME.program) + (ME.year ? " · " + esc(ME.year) : "") : "Student";
  return '<aside id="sb">' +
    '<div class="brand">' + botIcon(30) + "<b>LearnLink</b></div>" +
    '<button class="p sb-new" data-t="New chat" onclick="newChat()">' + ic("plus", 18) + "New chat</button>" +
    '<button class="it' + (S.searchOpen ? " on" : "") + '" data-t="Search chats" onclick="S.searchOpen=!S.searchOpen;render()">' + ic("search", 18) + "Search chats</button>" +
    (S.searchOpen ? '<input placeholder="Search your chats" value="' + esc(S.searchText) + '" style="width:100%;margin:2px 0 6px" oninput="S.searchText=this.value;$(\'rec\').innerHTML=savedChatList()">' +
      '<div id="rec">' + savedChatList() + "</div>" : "") +
    '<div class="lbl">My courses</div>' + courses +
    (LIVE ? '<button class="it" data-t="Join a class" onclick="openJoin()">' + ic("plus", 18) + "Join a class</button>" : "") + recent +
    '<div class="sb-foot"><div class="me">' + avatar(displayName(), ME.photo, 36) + '<span class="crs-t"><span>' + esc(displayName()) + "</span><small>" + me + "</small></span></div>" +
    '<button class="it' + (S.view === "settings" ? " on" : "") + '" data-t="Settings" onclick="openSettings()">' + ic("gear", 18) + "Settings</button></div></aside>"
}

// A round avatar: the photo if there is one, else initials on gold (ui-kit.js).
function avatar(name, photo, size) { return kitAvatar(name, photo, size) }

// Saved chats that match the search box; tap one to reopen it.
function savedChatList() {
  var q = S.searchText.toLowerCase(), found = SAVED_CHATS.filter(function (h) { return h.title.toLowerCase().indexOf(q) > -1 });
  return found.length ? found.map(function (h) {
    return '<button class="it rc" onclick="openChat(' + (+h.id) + ')">' + ic("chat", 15) + "<span>" + esc(h.title) + "</span></button>"
  }).join("") : '<p class="sm" style="padding:4px 10px">No chats yet</p>'
}

// On a phone, tapping outside the open menu closes it.
D.addEventListener("click", function (e) {
  if (!isPhone() || !S.sidebarOpen || S.screen !== "app") return;
  var t = e.target;
  if (t.closest && (t.closest("#sb") || t.closest('[aria-label="Menu"]'))) return;
  closeSidebar()
}, true);

/* ---------- going places (each asks first if a quiz is in progress: see leaveGuard() in student-courses.js) ---------- */
function newChat() {
  leaveGuard(function () {
    chatId = null;
    CHAT = [];
    SOURCES = [];
    lastTopic = null;
    S.view = "home";
    S.sourcesOpen = false;
    S.sourcesIndex = -1;
    closeSidebarOnPhone();
    render()
  })
}
function openCourse(i) {
  leaveGuard(function () {
    S.view = "course";
    S.course = i;
    S.selected = [];
    S.openModule = null;
    closeSidebarOnPhone();
    render()
  })
}
function openSettings() {
  leaveGuard(function () { S.view = "settings"; closeSidebarOnPhone(); render() })
}

/* ---------- home screen ---------- */
// Suggestions under the question box (live): one module from each of three different courses, phrased three ways.
// They change once a day, not on every redraw. Generic titles ("Course Overview", "Case Studies") are skipped.
function suggestions() {
  if (!LIVE) return ["What is the CIA triad?", "Ethics vs morality", "Flexbox vs grid"];
  var day = Math.floor(Date.now() / 864e5), ways = ["Explain ", "Quiz me on ", "Key terms in "];
  var perCourse = COURSES.map(function (c) {
    return c.modules.map(function (m) { return m.title })
      .filter(function (t) { return !/^(course overview|overview|introduction|applications|case studies|review|summary)$/i.test(t.trim()) })
  }).filter(function (ts) { return ts.length });
  var out = [];
  for (var i = 0; i < perCourse.length && out.length < 3; i++) {
    var ts = perCourse[(day + i) % perCourse.length], t = ts[(day + i) % ts.length];
    t = t.replace(/^(introduction to|intro to|(what|who) (is|are))\s+/i, "").replace(/\?$/, "");
    out.push(ways[out.length] + t)
  }
  return out
}

// Home: a greeting, the question box, chats to pick up again, and a card per course with its study tools.
var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function homeView() {
  var now = new Date(), h = now.getHours();
  var hello = (h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening") + (firstName() ? ", " + esc(firstName()) : "");
  var recent = SAVED_CHATS.slice(0, 3).map(function (c) {
    return '<button class="tile" onclick="openChat(' + (+c.id) + ')"><span class="tile-i">' + ic("chat", 18) + "</span>" +
      '<span class="tile-t"><b>' + esc(c.title) + "</b><small>Continue this chat</small></span>" + ic("right", 16) + "</button>"
  }).join("");
  var courses = COURSES.map(function (c, i) {
    var n = c.modules.length;
    return '<div class="ccard" style="' + ccStyle(i) + '"><button class="ccard-top" onclick="openCourse(' + i + ')">' + ic(courseIconName(i), 120, "ccard-bg") +
      "<b>" + esc(c.name) + "</b><span>" + esc(c.teacher || "No instructor assigned yet") + (c.college ? " · " + esc(c.college) : "") + "</span></button>" +
      '<div class="ccard-b"><span class="sm">' + (n ? n + " module" + (n > 1 ? "s" : "") : "No modules yet") + "</span>" +
      (n ? '<div class="ccard-acts">' + [["ask", "chat", "Ask"], ["sum", "summary", "Summary"], ["quiz", "quiz", "Quiz"], ["fc", "cards", "Flashcards"]].map(function (a) {
        return '<button onclick="courseGo(' + i + ",'" + a[0] + "')\">" + ic(a[1], 18) + a[2] + "</button>"
      }).join("") + "</div>" : "") + "</div></div>"
  }).join("");
  return '<div class="sc"><div class="home">' +
    '<div class="hello"><span>' + DAYS[now.getDay()] + ", " + MONTHS[now.getMonth()] + " " + now.getDate() + "</span><h1>" + hello + '</h1><div class="peek" aria-hidden="true">' + botIcon(104) + "</div></div>" +
    '<section class="hero"><h2>What do you want to study today?</h2>' +
    "<p>Your teachers’ modules come first, with sources. Anything else gets a clearly labeled general answer.</p>" +
    askBox("Ask anything about your courses…") +
    '<div class="hero-sug">' + suggestions().map(function (t) {
      return '<button class="sug" onclick="$(\'askInput\').value=this.textContent;$(\'askInput\').focus()">' + esc(t) + "</button>"
    }).join("") + "</div></section>" +
    (LIVE && !courses ? noClassCard() : "") +
    (recent ? '<h3 class="sech">Pick up where you left off</h3><div class="tiles">' + recent + "</div>" : "") +
    (courses ? '<h3 class="sech">Your courses</h3><div class="ccards">' + courses + "</div>" : "") +
    "</div></div>"
}

// A course card's Ask / Summary / Quiz / Flashcards: straight into that course's space, all modules.
function courseGo(i, tab) {
  S.course = i;
  S.selected = [];
  S.openModule = null;
  closeSidebarOnPhone();
  openSpace(tab)
}

// The question box. While an answer is being written, the send button is a Stop button.
function askBox(placeholder) {
  return '<div class="askb">' +
    '<textarea id="askInput" rows="1" placeholder="' + placeholder + '" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();ask()}"></textarea>' +
    (STOP ? '<button class="p send" aria-label="Stop answering" title="Stop" onclick="STOP&&STOP()">' + ic("stop", 18) + "</button>"
      : '<button class="p send" aria-label="Send" onclick="ask()">' + ic("up", 20) + "</button>") + "</div>"
}

/* ---------- chat ---------- */
function chatView() {
  if (S.view === "home") return { main: homeView() };
  var messages = CHAT.map(function (m, i) {
    if (m.question !== undefined) return questionBubble(m.question);
    return answerRow(m.html + ratingBar(m), m.streaming ? ' id="live"' : "", followUps(m, i))
  }).join("");
  var main = '<div class="sc" id="msgs" style="padding-right:' + (S.sourcesOpen ? "292px" : "22px") + '">' + messages + "</div>" +
    '<div style="padding:0 22px 16px">' + askBox("Ask a follow-up…") + "</div>";
  var list = SOURCES[S.sourcesIndex], side = "";
  if (list && S.sourcesOpen) side = sourcesPanel(list);
  else if (list) side = '<div id="tab" onclick="S.sourcesOpen=true;render()">Sources (' + list.items.length + ")</div>";
  return { main: main, side: side }
}

// Follow-ups under the latest answer: one tap asks again about the same topic (the server knows what "this" means
// from the chat so far). Only after module or general answers, not after small talk or errors.
// "Quiz me on this" is the gold one: the quickest way to check yourself.
var FOLLOW_UPS = [["Quiz me on this", "quiz"], ["Give me an example", "bulb"], ["Explain it more simply", "lines"], ["Ipaliwanag sa Filipino", "lang"]];
function followUps(m, i) {
  if (!LIVE || BUSY || i !== CHAT.length - 1 || !m.text || (m.mode !== "grounded" && m.mode !== "general")) return "";
  return '<div class="fu" role="group" aria-label="Ask a follow-up">' + FOLLOW_UPS.map(function (t, k) {
    return '<button class="sug' + (k ? "" : " gold") + '" onclick="$(\'askInput\').value=this.textContent;ask()">' + ic(t[1], 15) + t[0] + "</button>"
  }).join("") + "</div>"
}

// The Sources panel: each passage behind the answer, in its course's colour, with how well it matched as a bar.
// The whole card opens the module (the "Open module" button is there for the keyboard and screen readers).
function sourcesPanel(list) {
  var items = list.items.map(function (s, i) {
    var canOpen = s.course > -1, pct = (String(s.meta).match(/(\d+)% match/) || [])[1];
    return '<div class="src' + (S.sourceMarked === i + 1 ? " hl" : "") + (canOpen ? " can" : "") + '"' + (canOpen ? ' style="' + ccStyle(s.course) + '" onclick="openSource(' + i + ')"' : "") + ">" +
      '<div class="src-h"><span class="ct">' + (i + 1) + "</span><b>" + esc(s.title) + "</b></div>" +
      '<p class="src-q">' + esc(s.text) + "</p>" +
      '<div class="src-m">' + (pct ? '<span class="meter"><i style="width:' + pct + '%"></i></span>' : "") + "<span>" + s.meta + "</span></div>" +
      (canOpen ? '<button class="src-open" onclick="event.stopPropagation();openSource(' + i + ')">Open module' + ic("right", 14) + "</button>" : "") + "</div>"
  }).join("");
  return '<div id="pn">' +
    '<div class="pn-h"><div><b>Sources</b><div class="sm">' + esc(list.title) + "</div></div>" +
    '<button class="g" aria-label="Close sources" onclick="closeSources()">' + ic("x", 18) + "</button></div>" +
    '<div style="flex:1;overflow-y:auto;padding:12px">' + items + "</div>" +
    '<div class="sm" style="padding:10px 14px;border-top:1px solid var(--bd)">Only your enrolled courses are searched.</div></div>'
}

/* ---------- asking ---------- */
// The send button / Enter. Live: the real AI (askLive, student-ai.js). Demo: canned answers (askDemo, student-demo.js).
function ask() {
  var input = $("askInput"), q = input ? input.value.trim() : "";
  if (!q || BUSY) return;
  input.value = "";
  if (S.view === "home") S.view = "chat";
  CHAT.push({ question: q });
  LIVE ? askLive(q) : askDemo(q)
}
