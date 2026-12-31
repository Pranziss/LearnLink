/* ==========================================================================
       Study tools tab: the quiz questions, flashcards and summaries the AI made from this course's modules, as students
       get them. The teacher removes the ones that are wrong (and can put them back). Live only, loaded after faculty.js.
       The items come from POST /api/study with review: true (server.js); removing is saved by api/study.php.
       C().study["quiz|3"] = { state: "loading" | "ready" | "error", list, error } for the quiz of module 3.
       ========================================================================== */
var STK = "quiz";                      // what is shown: quiz | cards | summary
var STK_NAMES = { quiz: ["Quiz questions", "question"], cards: ["Flashcards", "flashcard"], summary: ["Summaries", "point"] };
var STUDY_ERR = {
  empty_module: "This module has no readable text yet, so there is nothing to make it from.",
  no_module: "This module has no readable text yet, so there is nothing to make it from.",
  study_failed: "The AI couldn’t make a good one this time.",
  model_unreachable: "The AI isn’t running on the server right now.",
  too_many_requests: "That was a lot of requests at once. Wait a minute."
};

// The published modules: [{ num, title }]. Hidden modules have no study tools.
function studyMods(c) {
  return c.raw.modules.filter(function (m) { return m.published; }).map(function (m) { return { num: +m.position, title: "Module " + m.position + ": " + m.title }; });
}
function studyDraw(c) { if (S.v === "course" && S.tab === "stu" && C() === c) render(); }

// Ask for the modules not loaded yet, at most 12 at a time (the server's limit), and show each as it arrives.
function studyLoad(c, kind) {
  c.study = c.study || {};
  var todo = studyMods(c).map(function (m) { return m.num; }).filter(function (n) { return !c.study[kind + "|" + n]; });
  if (!todo.length) return;
  todo.forEach(function (n) { c.study[kind + "|" + n] = { state: "loading" }; });
  (function next() {
    var part = todo.splice(0, 12);
    if (!part.length) return;
    var fail = function (code) {
      part.forEach(function (n) { if (c.study[kind + "|" + n].state === "loading") c.study[kind + "|" + n] = { state: "error", error: code }; });
      studyDraw(c);
    };
    fetch("/api/study", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: kind, course: c.id, modules: part, review: true }) }).then(function (r) {
      if (!r.ok) return r.json().then(function (j) { throw j.error; });
      var rd = r.body.getReader(), dc = new TextDecoder(), buf = "";
      return (function read() {
        return rd.read().then(function (x) {
          if (x.done) return;
          buf += dc.decode(x.value, { stream: true });
          var lines = buf.split("\n");
          buf = lines.pop();
          lines.filter(Boolean).map(JSON.parse).forEach(function (e) {
            if (e.type === "module") c.study[kind + "|" + e.num] = e.error ? { state: "error", error: e.error } : { state: "ready", list: e.items };
          });
          studyDraw(c);
          return read();
        });
      })();
    }).then(function () { fail(""); next(); }, function (e) { fail(typeof e === "string" ? e : ""); next(); });
  })();
}

function studyTab() {
  var c = C(), mods = studyMods(c), name = STK_NAMES[STK];
  setTimeout(function () { studyLoad(c, STK); }, 0);
  var top = '<div class="card"><b>What students practice with</b><div class="sm" style="margin-top:2px">The AI made these from your modules, so check them. Remove anything wrong or unclear, and students stop getting it. You can put it back anytime.</div></div>' +
    '<div class="seg">' + Object.keys(STK_NAMES).map(function (k) {
      return '<button class="' + (k === STK ? "on" : "") + '" onclick="STK=\'' + k + '\';render()">' + STK_NAMES[k][0] + "</button>";
    }).join("") + "</div>";
  if (!mods.length) return top + '<div class="card" style="text-align:center;padding:24px"><b>No published modules yet</b><p class="sm" style="margin:4px 0 0">Publish a module in Materials, then its study tools appear here.</p></div>';
  return top + mods.map(function (m) {
    var e = (c.study || {})[STK + "|" + m.num] || { state: "loading" }, h = '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><h3 style="font-size:16px;margin:0">' + E(m.title) + "</h3>";
    if (e.state === "loading") return h + '</div><p class="sm" style="margin:8px 0 0">Loading… If the AI hasn’t made these yet, it takes a few seconds.</p></div>';
    if (e.state === "error") return h + '</div><p class="sm" style="margin:8px 0">' + (STUDY_ERR[e.error] || "Couldn’t load this one. Check your connection.") + '</p><button onclick="studyRetry(' + m.num + ')">Try again</button></div>';
    var on = e.list.filter(function (x) { return !x.hidden; }).length;
    return h + '<span class="sm">' + (on === e.list.length ? on + " " + name[1] + (on === 1 ? "" : "s") : on + " of " + e.list.length + " shown to students") + "</span></div>" +
      (on ? "" : '<p class="sm" style="margin:6px 0 0;color:var(--er)">You removed all of these, so students see none for this module.</p>') +
      e.list.map(function (x, i) { return studyRow(m.num, i, x); }).join("") + "</div>";
  }).join("");
}
function studyRow(num, i, x) {
  var t = x.item, body;
  if (x.part === "questions") body = "<b>" + E(t.question) + "</b>" + t.options.map(function (o, k) {
      return '<div style="margin-top:3px;padding-left:22px;position:relative' + (k === t.answer ? ";font-weight:700;color:var(--ok)" : "") + '">' + (k === t.answer ? '<span style="position:absolute;left:0;top:1px" title="Right answer">' + ic("check", 16) + "</span>" : "") + E(o) + "</div>";
    }).join("") + (t.why ? '<div class="sm" style="margin-top:4px">Why: ' + E(t.why) + "</div>" : "");
  else if (x.part === "cards") body = "<b>" + E(t.front) + '</b><div style="margin-top:3px">' + E(t.back) + "</div>";
  else if (x.part === "terms") body = "<b>" + E(t.term) + "</b>: " + E(t.meaning);
  else body = E(t);
  return '<div class="row" style="align-items:flex-start"><div style="flex:1;min-width:0;line-height:1.5;overflow-wrap:anywhere' + (x.hidden ? ";opacity:.5" : "") + '">' + body + "</div>" +
    '<div style="flex-shrink:0;display:flex;flex-direction:column;align-items:center;gap:6px">' + (x.hidden ? '<span class="chip fl">Removed</span>' : "") +
    '<button class="' + (x.hidden ? "" : "dng") + '" aria-label="' + (x.hidden ? "Put back: " : "Remove: ") + EA(x.text) + '" onclick="studyHide(this,' + num + "," + i + ')">' + (x.hidden ? "Put back" : "Remove") + "</button></div></div>";
}
function studyRetry(num) { delete C().study[STK + "|" + num]; render(); }
function studyHide(btn, num, i) {
  var c = C(), kind = STK, x = c.study[kind + "|" + num].list[i], hide = !x.hidden;
  btn.disabled = true;
  api("study?action=" + (hide ? "hide" : "show"), { course_id: c.id, item: x.id, kind: kind, text: x.text }).then(function () {
    // the same question in another module goes with it
    Object.keys(c.study).forEach(function (k) { (c.study[k].list || []).forEach(function (y) { if (y.id === x.id) y.hidden = hide; }); });
    toast(hide ? "Removed. Students won’t get it anymore." : "Put back. Students can get it again.");
    studyDraw(c);
  }, function () { btn.disabled = false; toast("That didn’t work. Check your connection, then try again."); });
}
