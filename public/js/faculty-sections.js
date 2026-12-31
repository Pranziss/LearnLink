/* ==========================================================================
       Students tab: the course's sections, their join codes, and who is in them (api/sections.php).
       Loaded after faculty.js. Live only: ?demo keeps the sample "Enrollment" tab of faculty.js.
       C().secs holds the sections once loaded; refresh() makes new course objects, so they load again by themselves.
       ========================================================================== */
if (!window.LL_DEMO) {
  var SEC_ERR = {
    name_taken: "This course already has a section with that name.",
    bad_name: "Enter a section name, up to 40 characters.",
    not_in_section: "This student is no longer in that section. Reload the page to see the latest list.",
    not_found: "That section no longer exists. Reload the page to see the latest list."
  };
  function secErr(e) { return SEC_ERR[e && e.error] || "That didn’t work. Check your connection, then try again."; }
  function secFail(e) { toast(secErr(e)); }

  function secLoad(c) {
    c.secs = "loading";
    return api("sections?course_id=" + encodeURIComponent(c.id)).then(function (j) {
      c.secs = j.sections;
      c.onList = j.on_class_list;
      c.nsec = j.sections.length;
      render();
    }, function () { c.secs = "error"; render(); });
  }
  // After a change: the numbers on the home page and banner come from the course list, so load that again too.
  function secReload(msg) {
    closeM();
    return refresh(function () { render(); if (msg) toast(msg); });
  }
  function secById(id) { return C().secs.filter(function (s) { return +s.id === +id; })[0]; }
  function secPost(action, body, msg) { return api("sections?action=" + action, body).then(function () { return secReload(msg); }); }

  enr = function () {
    var c = C();
    if (!c.secs) setTimeout(function () { if (!c.secs) secLoad(c); }, 0);
    if (!c.secs || c.secs === "loading") return '<div class="card"><p class="sm" style="margin:0">Loading your sections…</p></div>';
    if (c.secs === "error") return '<div class="card"><b>Couldn’t load your sections</b><p class="sm" style="margin:4px 0 10px">Check your connection, then try again.</p><button onclick="C().secs=null;render()">Try again</button></div>';

    var top = '<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>Who can see this course</b>' +
      '<div class="sm">Only students who join with a section’s code' + (c.onList ? ", and the " + c.onList + " on your Classroom class list" : "") +
      '. All sections share the same modules.</div></span><button class="p" onclick="secNameM()">+ Add section</button></div>';
    if (!c.secs.length) return top + '<div class="card" style="text-align:center;padding:24px"><b>No sections yet</b>' +
      '<p class="sm" style="margin:4px 0 0">Add one, like BSIT 3A, then share its code with your class.</p></div>';

    return top + c.secs.map(function (s) {
      var n = s.students.length;
      return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="font-size:17px;margin:0">' + E(s.name) +
        '</h3><span style="display:flex;gap:8px"><button onclick="secNameM(' + s.id + ')">Rename</button><button class="dng" onclick="secDelM(' + s.id + ')">Delete</button></span></div>' +
        '<div class="sm" style="margin-top:10px">Join code</div><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:2px">' +
        '<b style="font-size:26px;letter-spacing:3px' + (s.open ? "" : ";opacity:.45") + '">' + E(s.join_code) + '</b><button onclick="secCopy(' + s.id + ')">Copy</button><button onclick="secCodeM(' + s.id + ')">New code</button></div>' +
        '<div class="row" style="margin-top:10px"><span style="flex:1"><b>Let students join</b><div class="sm">' +
        (s.open ? "Anyone with the code can join." : "Closed. The code doesn’t work right now.") + '</div></span><button class="sw' + (s.open ? " on" : "") +
        '" role="switch" aria-checked="' + s.open + '" aria-label="Let students join ' + EA(s.name) + '" onclick="secOpen(' + s.id + ')"></button></div>' +
        '<div class="mh">' + n + " student" + (n === 1 ? "" : "s") + "</div>" + (n ? s.students.map(function (x) {
          return '<div class="row"><span style="flex:1;min-width:0"><b>' + E(x.name) + '</b><div class="sm">' +
            [x.student_id, x.program, x.year_level].filter(Boolean).map(E).join(" · ") + '</div></span>' +
            (c.secs.length > 1 ? '<button aria-label="Move ' + EA(x.name) + ' to another section" onclick="secMoveM(' + s.id + "," + x.id + ')">Move</button>' : "") + '<button class="g dng" aria-label="Remove ' + EA(x.name) + '" title="Remove" onclick="secRemM(' + s.id + "," + x.id + ')">' + ic("x", 16) + "</button></div>";
        }).join("") : '<p class="sm" style="margin:4px 0 0">No one yet. Share the code with your class.</p>') + "</div>";
    }).join("");
  };

  function secNameM(id) {
    var s = id ? secById(id) : null;
    openM(mhead(s ? "Rename section" : "Add a section", s ? "" : '<div class="sm">It gets its own join code.</div>') +
      '<label class="sm" for="secName" style="display:block;margin-top:14px">Section name</label><input id="secName" maxlength="40" placeholder="BSIT 3A" value="' + EA(s ? s.name : "") +
      '" style="width:100%" onkeydown="if(event.key===\'Enter\')secSave(' + (id || 0) + ')"><p class="er" id="secEr"></p>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button onclick="closeM()">Cancel</button><button class="p" onclick="secSave(' + (id || 0) + ')">' + (s ? "Save" : "Add section") + "</button></div>");
  }
  function secSave(id) {
    var n = $("secName").value.trim();
    if (!n) { $("secEr").textContent = SEC_ERR.bad_name; return; }
    (id ? secPost("rename", { section_id: id, name: n }, "Section renamed") : secPost("add", { course_id: C().id, name: n }, "Section added. Share its code with your class."))
      .catch(function (e) { if ($("secEr")) $("secEr").textContent = secErr(e); else secFail(e); });
  }

  // "Are you sure?" with one action
  function secAsk(title, text, button, onclick, danger) {
    openM(mhead(title) + '<p style="margin:12px 0 14px;line-height:1.6">' + text + '</p><div style="display:flex;gap:8px;justify-content:flex-end"><button onclick="closeM()">Cancel</button><button class="' +
      (danger ? "dng solid" : "p") + '" onclick="' + onclick + '">' + button + "</button></div>");
  }
  function secDelM(id) {
    var s = secById(id), n = s.students.length;
    secAsk("Delete this section?", (n ? "The <b>" + n + "</b> student" + (n === 1 ? "" : "s") + " in <b>" : "No one is in <b>") + E(s.name) + "</b>" + (n ? " will no longer see this course" : "") +
      ". Your modules stay. This can’t be undone.", "Delete section", "secPost('delete',{section_id:" + (+id) + "},'Section deleted').catch(secFail)", true);
  }
  function secCodeM(id) {
    var s = secById(id);
    secAsk("Make a new code?", "The code <b>" + E(s.join_code) + "</b> will stop working. Students already in <b>" + E(s.name) + "</b> stay in.", "Make new code",
      "secPost('new_code',{section_id:" + (+id) + "},'New code ready').catch(secFail)");
  }
  function secMoveM(id, uid) {
    var s = secById(id), x = s.students.filter(function (y) { return +y.id === uid; })[0];
    openM(mhead("Move to another section", '<div class="sm"><b>' + E(x.name) + "</b> is in " + E(s.name) + ". They keep this course and their chats.</div>") +
      '<label class="sm" for="secTo" style="display:block;margin-top:14px">Move to</label><select id="secTo" style="width:100%">' +
      C().secs.filter(function (y) { return y !== s; }).map(function (y) { return '<option value="' + (+y.id) + '">' + E(y.name) + "</option>"; }).join("") +
      '</select><p class="er" id="secEr"></p><div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button onclick="closeM()">Cancel</button><button class="p" onclick="secMove(' + (+id) + "," + (+uid) + ')">Move student</button></div>');
  }
  function secMove(id, uid) {
    var to = +$("secTo").value;
    secPost("move", { section_id: id, user_id: uid, to_section_id: to }, "Student moved to " + secById(to).name)
      .catch(function (e) { if ($("secEr")) $("secEr").textContent = secErr(e); else secFail(e); });
  }
  function secRemM(id, uid) {
    var s = secById(id), x = s.students.filter(function (y) { return +y.id === uid; })[0];
    secAsk("Remove this student?", "<b>" + E(x.name) + "</b> will no longer see this course. They can join again with the code while joining is on.", "Remove",
      "secPost('remove_student',{section_id:" + (+id) + ",user_id:" + (+uid) + "},'Student removed').catch(secFail)", true);
  }
  function secOpen(id) {
    var s = secById(id), want = !s.open;
    api("sections?action=open", { section_id: id, open: want }).then(function () {
      s.open = want;
      toast(want ? "Students can join " + s.name : "Joining " + s.name + " is closed");
      render();
    }, secFail);
  }
  function secCopy(id) { copyText(secById(id).join_code); }
}
