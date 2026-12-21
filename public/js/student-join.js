/* =====================================================================================================================
   LearnLink student app: joining a class with the teacher's code (api/sections.php?action=join)
   ---------------------------------------------------------------------------------------------------------------------
   A student sees only the courses they are in. The dialog opens from "Join a class" in the menu, or from the card on
   the home screen when they have no course yet. Courses from a Classroom class list show up without a code.
   ===================================================================================================================== */

var JOIN = { open: false, code: "", error: "", busy: false };
var JOIN_ERRORS = {
  bad_code: "That code doesn’t match any class. Check it with your teacher.",
  join_closed: "Your teacher has closed joining for this class. Ask them to open it.",
  already_joined: "You’re already in this class."
};

function openJoin() {
  leaveGuard(function () {
    JOIN = { open: true, code: "", error: "", busy: false };
    closeSidebarOnPhone();
    render();
    $("joinCode").focus()
  })
}
function closeJoin() { JOIN.open = false; render() }

function joinClass() {
  if (JOIN.busy) return;
  if (JOIN.code.replace(/[^a-z0-9]/gi, "").length !== 6) { JOIN.error = "The code has 6 letters and numbers."; render(); return }
  JOIN.busy = true;
  JOIN.error = "";
  render();
  api("sections?action=join", { code: JOIN.code }).then(function (j) {
    return loadCourses(true).then(function () {
      JOIN.open = false;
      for (var i = 0; i < COURSES.length; i++) if (COURSES[i].id === j.course_id) return openCourse(i);
      render()
    })
  }).catch(function (e) {
    JOIN.busy = false;
    JOIN.error = JOIN_ERRORS[e && e.error] || "Couldn’t join right now. Check that you’re on the campus Wi‑Fi, then try again.";
    render()
  })
}

// Drawn by appView() (student-chat.js), on top of everything else.
function joinDialog() {
  if (!JOIN.open) return "";
  return '<div class="join-bg" onclick="if(event.target===this)closeJoin()">' +
    '<div class="card join" role="dialog" aria-modal="true" aria-labelledby="joinT"><h3 id="joinT">Join a class</h3>' +
    '<label for="joinCode">Type the 6-character code from your teacher.</label>' +
    '<input id="joinCode" type="text" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="' + esc(JOIN.code) + '" oninput="JOIN.code=this.value" onkeydown="if(event.key===\'Enter\')joinClass()">' +
    '<p class="er" role="alert">' + JOIN.error + "</p>" +
    '<div class="join-b"><button onclick="closeJoin()">Cancel</button><button class="p" onclick="joinClass()"' + (JOIN.busy ? " disabled" : "") + ">" + (JOIN.busy ? "Joining…" : "Join") + "</button></div></div></div>"
}

// Home screen, when the student is in no class yet.
function noClassCard() {
  return '<div class="card" style="text-align:center;padding:24px;margin-top:22px"><b>You’re not in any class yet</b>' +
    '<p class="sm" style="margin:4px 0 14px">Ask your teacher for the class code. Then your courses and their modules show up here.</p>' +
    '<button class="p" onclick="openJoin()">Join a class</button></div>'
}

D.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && JOIN.open) closeJoin()
});
