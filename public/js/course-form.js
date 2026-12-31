/* =====================================================================================================================
   Course details form, shared by the faculty page (teachers create and edit their own courses, like Google Classroom
   classes) and the admin page (every course). Loaded after the page's own script (needs its E / EA).
   Fields: subject code, course name, college, program, year level, semester, school year. The server checks them
   again and makes the course id (course_fields() / new_course_id() in api/courses.php).
   Year level is only a label: who sees a course is decided by its sections (join codes) or Classroom class list.
   While the code is typed, the subject codes already in use are suggested, so one subject keeps one code and name.
   ===================================================================================================================== */

// Same colleges and programs as COLG in admin.js (users). GE subjects are for all programs.
var CF_COLLEGES = {
  GE: ["General Education", []],
  CCIS: ["College of Computing and Information Sciences", ["BS Information Technology", "BS Computer Science"]],
  CCJ: ["College of Criminal Justice", ["BS Criminology"]],
  CTAS: ["College of Technology and Allied Sciences", ["BSIT major in Food Preparation Services Management", "BS Electrical Technology", "BS Electronics Technology"]]
};
var CF_YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year"], CF_TERMS = ["1st Semester", "2nd Semester", "Summer"];
var CF_ERRORS = {
  bad_code: "Enter the subject code, like IT 313", bad_course: "Enter the course name (at least 3 letters)",
  bad_year: "Choose a year level", bad_semester: "Choose a semester", bad_school_year: "Write the school year like 2026-2027",
  bad_program: "The program name is too long", forbidden: "You can only change your own courses.",
  has_students: "Students have already joined this course, so it can’t be deleted. Ask the admin if it really has to go."
};
var CF_CODES = null;   // subject codes in use: [{code, name, teacher}], loaded once per page

(function () {
  var s = document.createElement("style");
  s.textContent = ".cf-l{display:block;font-size:13px;color:var(--t2);margin:10px 0 4px}.cf-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}" +
    ".cf input,.cf select{width:100%;box-sizing:border-box}.cf-hint{font-size:12.5px;color:var(--t2);margin:5px 0 0;line-height:1.45}.cf-hint:empty{display:none}" +
    ".cf-note{font-size:12.5px;color:var(--t2);margin:10px 0 0;line-height:1.45}";
  document.head.appendChild(s);
})();

// "College of Computing and Information Sciences (CCIS)" or "CCIS" -> "CCIS"
function cfColCode(s) {
  s = String(s || "");
  var m = /\(([A-Z]+)\)\s*$/.exec(s);
  if (m) return m[1];
  for (var k in CF_COLLEGES) if (k === s || CF_COLLEGES[k][0] === s) return k;
  return s;
}
// The school year that starts in June: Dec 2026 -> 2026-2027, Mar 2027 -> 2026-2027
function cfThisSY() {
  var d = new Date(), y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1;
  return y + "-" + (y + 1);
}
// One line about a course (c as the API sends it): "BS Information Technology · 3rd year · 1st Semester 2026-2027"
function cfTerm(c) {
  var t = [c.program || (c.college === "GE" ? "All programs" : ""), c.year_level ? CF_YEARS[c.year_level - 1] : "",
    [c.semester, c.school_year].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
  return t || "No program or semester yet";
}
function cfPrgOpts(col, cur) {
  var l = (CF_COLLEGES[col] || ["", []])[1].slice();
  if (cur && l.indexOf(cur) < 0) l.push(cur);
  return '<option value="">' + (!col || col === "GE" ? "All programs" : "All programs in this college") + "</option>" + l.map(function (x) {
    return "<option" + (x === cur ? " selected" : "") + ">" + E(x) + "</option>";
  }).join("");
}
function cfSel(id, label, html, change) {
  return '<label class="cf-l" for="' + id + '">' + label + '</label><select id="' + id + '"' + (change ? ' onchange="' + change + '"' : "") + ">" + html + "</select>";
}
function cfInput(id, label, v, ph, extra) {
  return '<label class="cf-l" for="' + id + '">' + label + '</label><input id="' + id + '" value="' + EA(v || "") + '" placeholder="' + EA(ph) + '"' + (extra || "") + ">";
}

// The form. c = the course as the API sends it (empty for a new one); defaults: {college} for a new course.
// apiFn: the page's GET helper, to load the codes in use for suggestions.
function cfForm(c, defaults, apiFn) {
  var isNew = !c;
  c = c || defaults || {};
  var col = cfColCode(c.college);
  var html = '<div class="cf">' +
    cfInput("cf_code", "Subject code", c.code, "IT 313", ' list="cf_codes" autocomplete="off" maxlength="20" oninput="cfCodeTyped()"') +
    '<datalist id="cf_codes"></datalist><p class="cf-hint" id="cf_hint"></p>' +
    cfInput("cf_name", "Course name", c.name, "Systems Integration and Architecture", ' maxlength="120"') +
    cfSel("cf_col", "College", '<option value="">Select college</option>' + Object.keys(CF_COLLEGES).map(function (k) {
      return '<option value="' + k + '"' + (k === col ? " selected" : "") + ">" + E(CF_COLLEGES[k][0]) + " (" + k + ")</option>";
    }).join(""), "document.getElementById('cf_prg').innerHTML=cfPrgOpts(this.value,'')") +
    cfSel("cf_prg", "Program", cfPrgOpts(col, c.program)) +
    '<div class="cf-g2"><div>' + cfSel("cf_yr", "Year level", '<option value="">Any year</option>' + CF_YEARS.map(function (y, i) {
      return '<option value="' + (i + 1) + '"' + (+c.year_level === i + 1 ? " selected" : "") + ">" + y + "</option>";
    }).join("")) + "</div><div>" + cfSel("cf_sem", "Semester", '<option value="">Not set</option>' + CF_TERMS.map(function (t) {
      return "<option" + (t === (c.semester || (isNew ? CF_TERMS[0] : "")) ? " selected" : "") + ">" + t + "</option>";
    }).join("")) + "</div></div>" +
    cfInput("cf_sy", "School year", isNew ? cfThisSY() : c.school_year, "2026-2027", ' maxlength="9"') +
    '<p class="cf-note">Students see a course only after joining one of its sections with the code. Year level is only a label.</p>' +
    '<p class="er" id="cf_err"></p></div>';
  if (apiFn) setTimeout(function () { cfLoadCodes(apiFn); }, 0);
  return html;
}
function cfLoadCodes(apiFn) {
  var fill = function () {
    var dl = document.getElementById("cf_codes"), seen = {};
    if (!dl || !CF_CODES) return;
    dl.innerHTML = CF_CODES.filter(function (x) { return !seen[x.code] && (seen[x.code] = 1); }).map(function (x) {
      return '<option value="' + EA(x.code) + '">' + E(x.name) + "</option>";
    }).join("");
  };
  if (CF_CODES) return fill();
  apiFn("courses?action=codes").then(function (j) { CF_CODES = j.codes || []; fill(); }, function () {});
}
function cfNorm(s) { return String(s || "").toUpperCase().replace(/\s+/g, " ").trim(); }
// A code already in use: say who has it and offer its name, so the same subject keeps the same name.
function cfCodeTyped() {
  var code = cfNorm(document.getElementById("cf_code").value), hint = document.getElementById("cf_hint"), name = document.getElementById("cf_name");
  document.getElementById("cf_err").textContent = "";
  var same = (CF_CODES || []).filter(function (x) { return cfNorm(x.code) === code; });
  if (!code || !same.length) { hint.textContent = ""; return; }
  hint.innerHTML = "<b>" + E(code) + "</b> is already used for “" + E(same[0].name) + "”" +
    (same.length > 1 ? " (" + same.length + " courses)" : same[0].teacher ? " by " + E(same[0].teacher) : "") + ". You still get your own course.";
  if (!name.value.trim()) name.value = same[0].name;
}
// The values to send, or null (and the reason shown) when something is missing.
function cfValues() {
  var g = function (id) { return document.getElementById(id).value.trim(); };
  var v = { code: cfNorm(g("cf_code")), name: g("cf_name").replace(/\s+/g, " "), college: g("cf_col"), program: g("cf_prg"),
    year_level: g("cf_yr"), semester: g("cf_sem"), school_year: g("cf_sy").replace(/\s+/g, "") }, er = "";
  if (!/^[A-Z0-9][A-Z0-9 .-]{1,19}$/.test(v.code)) er = CF_ERRORS.bad_code;
  else if (v.name.length < 3) er = CF_ERRORS.bad_course;
  else if (!v.college) er = "Select a college";
  else if (v.school_year && !/^\d{4}-\d{4}$/.test(v.school_year)) er = CF_ERRORS.bad_school_year;
  cfError(er);
  return er ? null : v;
}
function cfError(e) {
  var el = document.getElementById("cf_err");
  if (el) el.textContent = e ? CF_ERRORS[e && e.error] || CF_ERRORS[e] || (typeof e === "string" ? e : "Could not save. Try again.") : "";
}
