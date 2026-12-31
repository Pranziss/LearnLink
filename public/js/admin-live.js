/* ==========================================================================
       Admin page on the database (loaded after admin.js).
       When the server answers, users, courses, statistics and the audit log come from MySQL through
       the PHP API, and every change is saved there. The sample data in admin.js is only shown in demo mode (?demo).
       AI settings are saved through api/settings.php and used by the server for every student's answer.
       Courses have a subject code, program, year level (a label only), semester and school year.
       Not in the database yet (hidden on the live page): archiving. Sections are made by teachers
       (faculty-sections.js); here their number is shown, and Edit user can move a student to another section.
       ========================================================================== */
S.live = false;
var OV = null, ACR7 = [], ACR30 = [];

function aapi(path, body) {
  return fetch("/api/db/" + path, body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Requested-With": "learnlink" },
    body: JSON.stringify(body)
  }).then(function (r) {
    return r.json().catch(function () { return { error: "php_unreachable" }; }).then(function (j) {
      if (!r.ok || j.error) throw j;
      return j;
    });
  });
}
var AERR = {
  email_taken: "That email already has an account", username_taken: "That username is taken", bad_email: "Only @bisu.edu.ph emails are accepted",
  cannot_delete_self: "You can’t delete your own account", cannot_disable_self: "You can’t deactivate your own account",
  missing_fields: "Fill in the name and email"
};
function aFail(e) {
  toast(AERR[e && e.error] || (e && e.error ? "Server said: " + e.error : "Could not reach the server"));
}

// "College of Computing and Information Sciences (CCIS)" or "CCIS" -> "CCIS"
function colCode(s) {
  if (!s) return "";
  var m = /\(([A-Z]+)\)\s*$/.exec(s);
  if (m) return m[1];
  if (COLG[s] || s === "GE") return s;
  for (var k in COLG) if (COLG[k][0] === s) return k;
  return s;
}
function colFull(k) {
  return COLG[k] ? COLG[k][0] + " (" + k + ")" : k;
}
function whenTxt(s) {
  var d = new Date(String(s).replace(" ", "T"));
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/* ---- load everything ---- */
function loadAll() {
  return Promise.all([aapi("auth?action=users"), aapi("courses"), aapi("stats?action=overview"), aapi("auth?action=audit"),
    aapi("settings?action=get").catch(function () { return null; })]).then(function (r) {
    if (r[4]) { S.lv = r[4].level; S.gen = r[4].general; S.aiSaved = { lv: r[4].level, gen: r[4].general }; }
    var users = r[0].users, courses = r[1].courses, wk = ago(7);
    OV = r[2];
    U = users.filter(function (x) { return x.role !== "admin"; }).map(function (x) {
      var stu = x.role === "student";
      return { id: +x.id, n: x.name, e: x.email, r: stu ? "Student" : "Faculty", st: x.status === "active" ? "active" : "inactive", col: colCode(x.college),
        prg: x.program || "", yr: x.year_level || "", sec: x.section || "", sid: stu ? x.student_id || "" : "", eid: stu ? "" : x.student_id || "",
        un: x.username || "", j: String(x.created_at || "").slice(0, 10) };
    });
    var cnt = function (role, f) { return U.filter(function (u) { return u.r === role && (!f || f(u)); }).length; };
    ADM.stu = cnt("Student"); ADM.stuW = cnt("Student", function (u) { return u.j >= wk; });
    ADM.fac = cnt("Faculty"); ADM.facW = cnt("Faculty", function (u) { return u.j >= wk; });
    ADM.active7 = OV.active7; ADM.active30 = OV.active30;
    SS = { active: cnt("Student", function (u) { return u.st === "active"; }), pending: 0, inactive: cnt("Student", function (u) { return u.st !== "active"; }) };
    FS = { active: cnt("Faculty", function (u) { return u.st === "active"; }), pending: 0, inactive: cnt("Faculty", function (u) { return u.st !== "active"; }) };
    SC = {}; FC = {};
    Object.keys(COLG).forEach(function (k) {
      SC[k] = cnt("Student", function (u) { return u.col === k; });
      FC[k] = cnt("Faculty", function (u) { return u.col === k; });
    });
    CRS = courses.map(function (c, i) {
      return { id: i + 1, dbid: c.id, raw: c, n: c.name, c: c.code || "No code", col: c.college, term: cfTerm(c), st: "active", mod: c.modules.length, nsec: c.sections || 0,
        s: [{ sec: "Instructor", fac: c.instructor || "", stu: c.students || 0 }] };
    });
    var rates = function (per) {
      return Object.keys(per).filter(function (k) { return per[k].t > 0; }).map(function (k) {
        return [OV.names[k] || k, Math.round(per[k].m / per[k].t * 100), per[k].t];
      }).sort(function (a, b) { return b[2] - a[2]; });
    };
    ACR7 = rates(OV.courses7); ACR30 = rates(OV.courses);
    QSRC = [["Answered from modules", OV.modes.grounded], ["General answer (labeled)", OV.modes.general], ["Not in the modules", OV.modes.none]];
    QH = OV.hours;
    QT = OV.terms.length ? OV.terms : [["No questions yet", 0]];
    REQ = [];
    AU = r[3].log.map(function (a) { return [whenTxt(a.created_at), a.actor.split(" · ")[0], a.actor.split(" · ")[1] ? a.actor.split(" · ")[1] + ": " + a.action : a.action]; });
    S.live = true;
    render();
  });
}

/* ---- statistics ---- */
var _DAYSsample = DAYS;
DAYS = function (n) {
  if (!S.live) return _DAYSsample(n);
  return OV.days.slice(-n).map(function (x) {
    var p = x.d.split("-");
    return { d: new Date(+p[0], +p[1] - 1, +p[2]), t: x.t, m: x.m };
  });
};
var _crsRates = crsRates;
crsRates = function () {
  if (S.live) ACR = S.rng === 30 ? ACR30 : ACR7;
  if (S.live && !ACR.length) return '<div class="card"><b>Answered from modules, by course</b><p class="sm" style="margin:8px 0 0">No questions in the last ' + S.rng + ' days yet.</p></div>';
  return _crsRates();
};

/* ---- users ---- */
var _log = log;
log = function (t) { if (!S.live) _log(t); };      // live: the server writes the audit log

var _addU = addU;
addU = function (role) {
  _addU(role);
  if (!S.live) return;
  var m = $("mdh");
  [].slice.call(m.querySelectorAll("p.sm")).forEach(function (p) {
    if (/verification email/.test(p.textContent)) p.textContent = "LearnLink creates the account with a temporary password. You’ll see it once, so give it to them privately.";
  });
  [].slice.call(m.querySelectorAll("button")).forEach(function (b) { if (b.textContent === "Send invite") b.textContent = "Create account"; });
};
var _saveAdd = saveAdd;
saveAdd = function (role) {
  if (!S.live) return _saveAdd(role);
  var v = readF(role, "a_"), s = role === "Student";
  v.sid = s ? $("a_id").value.trim() : "";
  v.eid = s ? "" : $("a_id").value.trim();
  var er = check(role, v);
  if (er) { $("me").textContent = er; return; }
  aapi("auth?action=create_user", { role: role.toLowerCase(), name: v.n, email: v.e.toLowerCase(), username: v.un, student_id: s ? v.sid : v.eid,
    college: colFull(v.col), program: v.prg, year_level: v.yr, section: v.sec }).then(function (j) {
    openM(mhead("Account created") + '<p style="margin:12px 0 4px;line-height:1.6"><b>' + E(v.n) + '</b> can now log in with <b>' + E(v.e.toLowerCase()) +
      '</b> and this temporary password:</p><div class="card" style="text-align:center;font-size:22px;font-weight:800;letter-spacing:2px;margin:8px 0">' + E(j.temp_password) +
      '</div><p class="sm" style="margin:0 0 14px">It is shown only once. Give it to them privately.</p><div style="display:flex;justify-content:flex-end"><button class="p" onclick="closeM()">Done</button></div>');
    UF = { q: "", col: "all", role: "all", st: "all", rg: "all", from: "", to: "" };
    return loadAll();
  }, function (e) { $("me").textContent = AERR[e && e.error] || "Could not save: " + (e && e.error || "server unreachable"); });
};
var _saveEdit = saveEdit;
saveEdit = function (id) {
  if (!S.live) return _saveEdit(id);
  var u = U.filter(function (x) { return x.id === id; })[0], s = u.r === "Student", v = readF(u.r, "u_");
  v.sid = s ? $("u_id").value.trim() : "";
  v.eid = s ? "" : $("u_id").value.trim();
  var er = check(u.r, v, id);
  if (er) { $("me").textContent = er; return; }
  aapi("auth?action=update_user", { id: id, name: v.n, email: v.e.toLowerCase(), college: colFull(v.col), program: v.prg, year_level: v.yr, section: v.sec,
    student_id: s ? v.sid : v.eid, status: $("u_sw").classList.contains("on") ? "active" : "disabled" }).then(function () {
    closeM(); toast("Changes saved"); return loadAll();
  }, function (e) { $("me").textContent = AERR[e && e.error] || "Could not save: " + (e && e.error || "server unreachable"); });
};
// Edit user: "Reset password" sets a new temporary password (shown once) for someone who forgot theirs.
var _editU = editU;
editU = function (id) {
  _editU(id);
  if (!S.live) return;
  var me = $("me");
  if (!me) return;
  var d = document.createElement("div");
  d.innerHTML = '<div class="mh">Password</div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><div class="sm">Forgot their password? Give them a new temporary one. Their old password stops working.</div>' +
    '<button style="flex-shrink:0" onclick="resetPw(' + id + ')">Reset password</button></div>';
  me.parentNode.insertBefore(d, me);
  if (U.filter(function (x) { return x.id === id; })[0].r !== "Student") return;
  var k = document.createElement("div");
  k.id = "u_cls";
  me.parentNode.insertBefore(k, d);
  loadClasses(id);
};
// Edit user, students: the classes they are in, each with a "Move to" list of every section.
function loadClasses(id) {
  var box = $("u_cls"), head = '<div class="mh">Classes</div>';
  box.innerHTML = head + '<p class="sm" style="margin:0">Loading…</p>';
  aapi("sections?action=student&user_id=" + id).then(function (j) {
    var inCourse = {};
    j.classes.forEach(function (c) { inCourse[c.course_id] = 1; });
    var label = function (x) { return (x.code ? x.code + " " : "") + x.course + (x.teacher ? " · " + x.teacher : ""); };
    box.innerHTML = head + (j.classes.map(function (c) {
      // sections of this course first, then courses the student is not in yet
      var g = {}, order = [c.course_id];
      j.sections.forEach(function (s) {
        if (+s.id === +c.id || (s.course_id !== c.course_id && inCourse[s.course_id])) return;
        (g[s.course_id] = g[s.course_id] || []).push(s);
        if (order.indexOf(s.course_id) < 0) order.push(s.course_id);
      });
      var o = order.filter(function (k) { return g[k]; }).map(function (k) {
        return '<optgroup label="' + EA(label(g[k][0])) + '">' + g[k].map(function (s) { return '<option value="' + (+s.id) + '">' + E(s.name) + "</option>"; }).join("") + "</optgroup>";
      }).join("");
      return '<div style="padding:6px 0"><b>' + E(c.name) + '</b> <span class="sm">' + E(label(c)) + "</span>" + (o ? '<div style="display:flex;gap:8px;margin-top:4px"><select id="mv' + (+c.id) +
        '" aria-label="Move from ' + EA(c.name) + ' to" style="flex:1;min-width:0"><option value="">Move to…</option>' + o + '</select><button onclick="moveStu(' + id + "," + (+c.id) + ')">Move</button></div>' : "") + "</div>";
    }).join("") || '<p class="sm" style="margin:0">Not in any class yet. They join with a section’s code.</p>') + '<p class="er" id="u_clsEr"></p>';
  }, function () { box.innerHTML = head + '<p class="sm" style="margin:0">Couldn’t load their classes. Close this and try again.</p>'; });
}
function moveStu(id, from) {
  var to = $("mv" + from).value, er = $("u_clsEr");
  if (!to) { er.textContent = "Choose a section first"; return; }
  aapi("sections?action=move", { section_id: from, user_id: id, to_section_id: +to }).then(function () {
    toast("Student moved");
    if ($("u_cls")) loadClasses(id);
    return loadAll();
  }, function (e) {
    er.textContent = { already_in_course: "They are already in another section of that course.", not_in_section: "They are no longer in that section. Close this and try again.",
      not_found: "That section no longer exists. Close this and try again." }[e && e.error] || "That didn’t work. Try again.";
  });
}
function resetPw(id) {
  var u = U.filter(function (x) { return x.id === id; })[0];
  openM(mhead("Reset password?") + '<p style="margin:12px 0;line-height:1.6"><b>' + E(u.n) + '</b> (' + E(u.e) + ') will get a new temporary password. Their current password will stop working.</p>' +
    '<div style="display:flex;gap:8px;justify-content:flex-end"><button onclick="editU(' + id + ')">Cancel</button><button class="p" onclick="doResetPw(' + id + ')">Reset password</button></div>');
}
function doResetPw(id) {
  var u = U.filter(function (x) { return x.id === id; })[0];
  aapi("auth?action=reset_password", { id: id }).then(function (j) {
    openM(mhead("Password reset") + '<p style="margin:12px 0 4px;line-height:1.6"><b>' + E(u.n) + '</b> can now log in with <b>' + E(u.e) +
      '</b> and this temporary password:</p><div class="card" style="text-align:center;font-size:22px;font-weight:800;letter-spacing:2px;margin:8px 0">' + E(j.temp_password) +
      '</div><p class="sm" style="margin:0 0 14px">It is shown only once. Check their school ID, then give it to them privately.</p><div style="display:flex;justify-content:flex-end"><button class="p" onclick="closeM()">Done</button></div>');
    return loadAll();
  }, aFail);
}
var _confDel = confDel;
confDel = function (id) {
  if (!S.live) return _confDel(id);
  aapi("auth?action=delete_user", { id: id }).then(function () { closeM(); toast("User deleted"); return loadAll(); }, aFail);
};

/* ---- courses: one instructor per course in the database ---- */
var _setFac = setFac;
setFac = function (id, si, name) {
  if (!S.live) return _setFac(id, si, name);
  var c = gc(id), f = U.filter(function (u) { return u.r === "Faculty" && u.n === name; })[0];
  aapi("courses?action=assign", { course_id: c.dbid, faculty_id: f ? f.id : null }).then(function () {
    toast(f ? f.n + " can now upload materials for " + c.n : "Instructor removed"); return loadAll();
  }, aFail);
};
var _ccard = ccard;
ccard = function (c) {
  var h = _ccard(c);
  if (!S.live) return h;
  return h.replace(/<button [^>]*onclick="arch\(\d+\)">[^<]*<\/button>/, "")
    .replace(/<span><b>1<\/b> section<\/span>/, "<span><b>" + c.nsec + "</b> section" + (c.nsec === 1 ? "" : "s") + "</span>")
    .replace(/<span class="sm" style="width:96px">(\d+ students|No students yet)<\/span>/g, "")
    .replace(/<button class="g dng" aria-label="Remove section[^>]*>✕<\/button>/g, "")
    .replace(/<div class="row"><input id="ns\d+"[\s\S]*<p class="er" id="ne\d+"><\/p>/, "");
};
// one instructor per course: show instructors instead of sections, and count students once
var _cstats = cstats;
cstats = function () {
  var h = _cstats();
  if (!S.live) return h;
  var withFac = CRS.filter(function (c) { return facOk(c.s[0].fac); }).length;
  return h.replace(/<div class="sm">Sections<\/div><div class="big">\d+<\/div><div class="sm">across all courses<\/div>/,
      '<div class="sm">Instructors assigned</div><div class="big">' + withFac + '</div><div class="sm">of ' + CRS.length + ' courses</div>')
    .replace(/<div class="sm">Students enrolled<\/div><div class="big">[\d,]+<\/div><div class="sm">in listed sections<\/div>/,
      '<div class="sm">Students</div><div class="big">' + ADM.stu.toLocaleString() + '</div><div class="sm">see only the courses they joined</div>')
    .replace("Every section has an instructor", "Every course has an instructor").replace("No instructor assigned. Click to filter", "No instructor yet. Click to filter");
};
// Course form: the shared one (course-form.js), also used by teachers for their own courses.
var _cform = cform;
cform = function (c) {
  if (!S.live) return _cform(c);
  return cfForm(c ? c.raw : null, null, aapi);
};
var _addC = addC;
addC = function () {
  _addC();
  if (S.live) { var x = $("mdh").querySelector(".sm"); if (x) x.textContent = "Teachers can also create their own. Choose its instructor right after."; }
};
var _saveC = saveC;
saveC = function (id) {
  if (!S.live) return _saveC(id);
  var v = cfValues();
  if (!v) return;
  var done = function (msg) { CF_CODES = null; closeM(); toast(msg); return loadAll(); };
  if (id) { v.course_id = gc(id).dbid; aapi("courses?action=update_course", v).then(function () { return done("Changes saved"); }, cfError); }
  else aapi("courses?action=create_course", v).then(function () { return done("Course created. Choose its instructor next."); }, cfError);
};
var _confC = confC;
confC = function (id) {
  if (!S.live) return _confC(id);
  aapi("courses?action=delete_course", { course_id: gc(id).dbid }).then(function () { closeM(); toast("Course deleted"); return loadAll(); }, aFail);
};
var _delC = delC;
delC = function (id) {
  _delC(id);
  if (!S.live) return;
  var p = $("mdh").querySelector("p.sm");
  if (p) p.textContent = "This removes its modules, uploaded files and chat statistics from LearnLink. It can’t be undone.";
};

var _home = home;
home = function () {
  var h = _home();
  if (!S.live) return h;
  var withFac = CRS.filter(function (c) { return facOk(c.s[0].fac); }).length;
  return h.replace(/<div class="sm">\d+ sections?<\/div>/, '<div class="sm">' + withFac + ' with an instructor</div>');
};

// no archiving yet, and sections belong to the teachers: no "Archived" filter, no "Most sections" sort
var _crs = crs;
crs = function () {
  var h = _crs();
  if (!S.live) return h;
  return h.replace('placeholder="Search courses, sections, instructors"', 'placeholder="Search courses or instructors"')
    .replace(/<select aria-label="Status"[\s\S]*?<\/select>/, "")
    .replace(/<option value="sec"[^>]*>[^<]*<\/option>/, "");
};

/* ---- AI settings: saved on the server, used for every student's answer ---- */
var _sv = sv;
sv = function () {
  if (!S.live) return _sv();
  aapi("settings?action=save", { level: S.lv, general: S.gen }).then(function (s) {
    S.lv = s.level; S.gen = s.general; S.aiSaved = { lv: s.level, gen: s.general };
    toast("Saved. Every student’s answers now use these settings.");
    return loadAll();
  }, aFail);
};
// "Try a question": asks the server what the real module search finds at the chosen match level.
function runPreview(q) {
  S.pv = { q: q, busy: true };
  render();
  fetch("/api/ai/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: q, level: S.lv, general: S.gen }) })
    .then(function (r) { return r.json(); })
    .then(function (j) { if (j.error) throw j; S.pv = { q: q, r: j, lv: S.lv }; render(); })
    .catch(function () { S.pv = { q: q, err: true }; render(); });
}
var _pr = pr;
pr = function () {
  if (!S.live) return _pr();
  var q = $("pq").value.trim();
  if (q) runPreview(q);
};
function previewCard(p) {
  var h = '<div class="card" style="background:var(--s1)"><div class="sm">At these settings, “' + E(p.q) + '” would get:</div><div style="margin-top:8px">';
  if (p.busy) return h + '<span class="sm">Checking the modules…</span></div></div>';
  if (p.err) return h + '<span class="chip fl">Could not check right now</span><div class="sm" style="margin-top:6px">The AI server did not answer. Try again in a moment.</div></div></div>';
  var r = p.r, mode = r.mode === "general" || r.mode === "none" ? (S.gen && !r.generalBlocked ? "general" : "none") : r.mode;
  h += {
    grounded: '<span class="chip ok">An answer from the modules, with sources</span>',
    chat: '<span class="chip ok">A short friendly reply (small talk)</span>',
    general: '<span class="chip pr">A general answer, labeled as not from the modules</span>',
    none: '<span class="chip fl">No answer: the student is told it is not in their modules</span>'
  }[mode];
  if (r.sources.length) h += '<div style="margin-top:8px">' + r.sources.map(function (s) {
    return '<div class="sm">• ' + E(s.title) + " · " + E(s.course) + " · " + Math.round(s.match * 100) + "% match</div>";
  }).join("") + "</div>";
  else if (mode !== "chat") h += '<div class="sm" style="margin-top:6px">No module passed the “' + LB[S.lv - 1] + '” match level.' +
    (S.lv > 1 ? " A looser level may find one." : "") + "</div>";
  return h + "</div></div>";
}
var _ai = ai;
ai = function () {
  if (!S.live) return _ai();
  var p = S.pv;
  S.pv = null;
  var h = _ai();                                    // the page without the sample score card
  S.pv = p;
  if (p && p.q && !p.busy && !p.err && (!p.r || p.lv !== S.lv)) {   // the level changed: check again
    setTimeout(function () { runPreview(p.q); }, 0);
    p = { q: p.q, busy: true };
  }
  var changed = S.aiSaved && (S.aiSaved.lv !== S.lv || S.aiSaved.gen !== S.gen);
  return h.replace('<button class="p" onclick="sv()">Save settings</button>',
    (p && p.q ? previewCard(p) : "") + '<div style="display:flex;align-items:center;gap:12px"><button class="p" onclick="sv()">Save settings</button>' +
    '<span class="sm">' + (changed ? "Not saved yet. Students still get the saved settings." : "These are the settings students get now.") + "</span></div>");
};

/* ---- privacy: students download or delete their own data in Settings ---- */
var _pv = pv;
pv = function () {
  if (!S.live || S.pt !== "req") return _pv();
  return _pv().replace(/<div class="card"><b>Retention<\/b>[\s\S]*$/, "") +
    '<div class="card"><b>Students handle their own data</b><p class="sm" style="margin:2px 0 0">Under the Data Privacy Act, students can download everything LearnLink keeps about them, or delete their chats, from their own Settings page. Each download and deletion is recorded in the audit log, so there are no requests to approve here.</p></div>';
};

// Sample data only in demo mode (?demo, see gate.js). Otherwise the page stays hidden until the real data is in.
if (!window.LL_DEMO) loadAll().then(LL_ready, function (e) { LL_authError(e) ? LL_toLogin() : LL_fail(); });
