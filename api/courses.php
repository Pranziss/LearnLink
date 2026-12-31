<?php
// Courses and their modules. Students see published modules; faculty create, see and edit their own courses; admin sees all.
require __DIR__ . '/_boot.php';
require __DIR__ . '/_export.php';
$act = $_GET['action'] ?? 'list';
$u = need();
$b = body();

function module_course($id) {                 // course id that owns this module, or fail
    $c = q('SELECT course_id FROM modules WHERE id = ?', [$id])->fetchColumn();
    if (!$c) fail('not_found', 404);
    return $c;
}

// Course details from the admin form, checked. The id is not here: it is made once, on create, and never changes.
function course_fields($b) {
    $f = [
        'name'        => trim(preg_replace('/\s+/', ' ', $b['name'] ?? '')),
        'code'        => strtoupper(trim(preg_replace('/\s+/', ' ', $b['code'] ?? ''))),
        'college'     => trim($b['college'] ?? ''),
        'program'     => trim($b['program'] ?? ''),
        'year_level'  => ($b['year_level'] ?? '') === '' || $b['year_level'] === null ? null : (int)$b['year_level'],
        'semester'    => trim($b['semester'] ?? ''),
        'school_year' => trim($b['school_year'] ?? ''),
    ];
    if (mb_strlen($f['name']) < 3 || mb_strlen($f['name']) > 120) fail('bad_course');
    if (!preg_match('/^[A-Z0-9][A-Z0-9 .-]{1,19}$/', $f['code'])) fail('bad_code');
    if (mb_strlen($f['program']) > 120) fail('bad_program');
    if ($f['year_level'] !== null && ($f['year_level'] < 1 || $f['year_level'] > 5)) fail('bad_year');
    if (!in_array($f['semester'], ['', '1st Semester', '2nd Semester', 'Summer'], true)) fail('bad_semester');
    if ($f['school_year'] !== '') {
        if (!preg_match('/^(\d{4})-(\d{4})$/', $f['school_year'], $y) || (int)$y[2] !== (int)$y[1] + 1) fail('bad_school_year');
    }
    return $f;
}
// A new course id from the subject code (it-313), with -2, -3... when another teacher of the same subject already has one.
function new_course_id($code) {
    $base = substr(slug($code), 0, 40);
    for ($i = 1, $id = $base; q('SELECT 1 FROM courses WHERE id = ?', [$id])->fetch(); $id = "$base-" . ++$i);
    return $id;
}

if ($act === 'list') {
    $sql = 'SELECT c.id, c.name, c.code, c.college, c.program, c.year_level, c.semester, c.school_year, c.faculty_id, f.name AS instructor FROM courses c LEFT JOIN users f ON f.id = c.faculty_id';
    if ($u['role'] === 'faculty') $courses = q($sql . ' WHERE c.faculty_id = ? ORDER BY c.name', [$u['id']])->fetchAll();
    else $courses = q($sql . ' ORDER BY c.name')->fetchAll();
    if ($u['role'] === 'student') { $mine = student_course_ids($u); $courses = array_values(array_filter($courses, fn($c) => in_array($c['id'], $mine, true))); }
    $all = [];                                    // emails of every student in these courses, to count each student once
    foreach ($courses as &$c) {
        $staff = $u['role'] !== 'student';
        if ($staff) {                             // students who joined a section or are on the Classroom class list
            $in = q('SELECT x.email FROM enrollments e JOIN sections s ON s.id = e.section_id JOIN users x ON x.id = e.user_id WHERE s.course_id = ?
                     UNION SELECT r.email FROM classroom_roster r WHERE r.course_id = ?', [$c['id'], $c['id']])->fetchAll(PDO::FETCH_COLUMN);
            $c['students'] = count($in); $all += array_flip($in);
            $c['sections'] = (int)q('SELECT COUNT(*) FROM sections WHERE course_id = ?', [$c['id']])->fetchColumn();
        } else $c['section'] = q('SELECT s.name FROM enrollments e JOIN sections s ON s.id = e.section_id WHERE e.user_id = ? AND s.course_id = ?', [$u['id'], $c['id']])->fetchColumn() ?: null;
        $c['modules'] = q('SELECT id, position, title, published FROM modules WHERE course_id = ?' . ($staff ? '' : ' AND published = 1') . ' ORDER BY position', [$c['id']])->fetchAll();
        foreach ($c['modules'] as &$m) {
            $m['published'] = (bool)$m['published'];
            $m['files'] = $staff ? q('SELECT id, original_name AS name, size_bytes AS size, status, error, (stored_name IS NOT NULL) AS has_original, EXISTS(SELECT 1 FROM classroom_items ci WHERE ci.material_id = materials.id) AS from_classroom, created_at FROM materials WHERE module_id = ? ORDER BY id', [$m['id']])->fetchAll() : [];
        }
    }
    out(['courses' => $courses, 'students' => $u['role'] === 'student' ? null : count($all)]);
}

// One module's text, as the AI reads it, plus its files. Students: published modules of courses they can see.
if ($act === 'module_text') {
    $m = q('SELECT id, course_id, position, title, published FROM modules WHERE id = ?', [(int)($_GET['id'] ?? 0)])->fetch();
    if (!$m) fail('not_found', 404);
    $ok = $u['role'] === 'student' ? $m['published'] && student_can_see($u, $m['course_id']) : can_manage($u, $m['course_id']);
    if (!$ok) fail('forbidden', 403);
    $files = q('SELECT id, original_name AS name, (stored_name IS NOT NULL) AS has_original, extracted_text FROM materials WHERE module_id = ? AND status = "ready" ORDER BY id', [$m['id']])->fetchAll();
    out(['title' => $m['title'], 'position' => (int)$m['position'],
         'text' => implode("\n\n", array_filter(array_map(fn($f) => trim((string)$f['extracted_text']), $files))),
         'files' => array_map(fn($f) => ['id' => (int)$f['id'], 'name' => $f['name'], 'download' => (bool)$f['has_original']], $files)]);
}

if ($u['role'] === 'student') fail('forbidden', 403);

// Courses are made like Google Classroom classes: any teacher creates their own and becomes its instructor.
// The admin sees, edits, reassigns and deletes every course; a teacher only their own (can_manage).

// Subject codes already in use, so teachers reuse the same code and name for one subject.
if ($act === 'codes') {
    out(['codes' => q('SELECT c.code, c.name, f.name AS teacher FROM courses c LEFT JOIN users f ON f.id = c.faculty_id WHERE c.code <> "" ORDER BY c.code, c.name')->fetchAll()]);
}
if ($act === 'create_course') {
    $f = course_fields($b);
    $id = new_course_id($f['code']);
    $fac = $u['role'] === 'faculty' ? $u['id'] : (($b['faculty_id'] ?? null) ?: null);
    q('INSERT INTO courses (id, name, code, college, program, year_level, semester, school_year, faculty_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [$id, $f['name'], $f['code'], $f['college'], $f['program'], $f['year_level'], $f['semester'], $f['school_year'], $fac]);
    audit($u, "Created course {$f['code']} {$f['name']}");
    out(['id' => $id, 'kb' => export_modules()], 201);
}
if ($act === 'assign') {
    $a = need('admin');
    $f = $b['faculty_id'] ? q('SELECT name FROM users WHERE id = ? AND role = "faculty"', [$b['faculty_id']])->fetchColumn() : null;
    if ($b['faculty_id'] && !$f) fail('not_faculty');
    $cn = q('SELECT name FROM courses WHERE id = ?', [$b['course_id'] ?? ''])->fetchColumn();
    if (!$cn) fail('not_found', 404);
    q('UPDATE courses SET faculty_id = ? WHERE id = ?', [$b['faculty_id'] ?: null, $b['course_id']]);
    audit($a, $f ? "Assigned $f to $cn" : "Removed the instructor from $cn");
    out(['ok' => true]);
}
if ($act === 'update_course') {
    $cid = (string)($b['course_id'] ?? '');
    if (!q('SELECT 1 FROM courses WHERE id = ?', [$cid])->fetch()) fail('not_found', 404);
    if (!can_manage($u, $cid)) fail('forbidden', 403);
    $f = course_fields($b);
    q('UPDATE courses SET name = ?, code = ?, college = ?, program = ?, year_level = ?, semester = ?, school_year = ? WHERE id = ?',
      [$f['name'], $f['code'], $f['college'], $f['program'], $f['year_level'], $f['semester'], $f['school_year'], $cid]);
    audit($u, "Edited course {$f['code']} {$f['name']}");
    out(['kb' => export_modules()]);
}
if ($act === 'delete_course') {
    $c = q('SELECT id, name FROM courses WHERE id = ?', [$b['course_id'] ?? ''])->fetch();
    if (!$c) fail('not_found', 404);
    if (!can_manage($u, $c['id'])) fail('forbidden', 403);
    // A teacher may delete a course only while no student is in it (a mistake, a test). After that only the admin can.
    if ($u['role'] !== 'admin' && q('SELECT 1 FROM enrollments e JOIN sections s ON s.id = e.section_id WHERE s.course_id = ?
                                     UNION SELECT 1 FROM classroom_roster r WHERE r.course_id = ?', [$c['id'], $c['id']])->fetch()) fail('has_students', 409);
    foreach (glob("$ROOT/storage/uploads/{$c['id']}/*") ?: [] as $f) @unlink($f);
    @rmdir("$ROOT/storage/uploads/{$c['id']}");
    q('DELETE FROM courses WHERE id = ?', [$c['id']]);      // modules, materials, sections and Classroom links go with it
    foreach (glob("$ROOT/modules/{$c['id']}/*.md") ?: [] as $f) @unlink($f);
    @rmdir("$ROOT/modules/{$c['id']}");
    audit($u, 'Deleted course ' . $c['name']);
    out(['kb' => export_modules()]);
}
if ($act === 'add_module') {
    $cid = $b['course_id'] ?? ''; if (!can_manage($u, $cid)) fail('forbidden', 403);
    $t = trim(preg_replace('/\s+/', ' ', $b['title'] ?? '')); if ($t === '' || mb_strlen($t) > 160) fail('bad_title');
    $pos = (int)q('SELECT COALESCE(MAX(position), 0) + 1 FROM modules WHERE course_id = ?', [$cid])->fetchColumn();
    q('INSERT INTO modules (course_id, position, title, published) VALUES (?,?,?,0)', [$cid, $pos, $t]);   // hidden until the teacher publishes
    out(['id' => db()->lastInsertId(), 'position' => $pos], 201);
}

// the rest work on one existing module
$mid = (int)($b['module_id'] ?? 0); $cid = module_course($mid);
if (!can_manage($u, $cid)) fail('forbidden', 403);

if ($act === 'rename_module') {
    $t = trim(preg_replace('/\s+/', ' ', $b['title'] ?? '')); if ($t === '' || mb_strlen($t) > 160) fail('bad_title');
    q('UPDATE modules SET title = ? WHERE id = ?', [$t, $mid]);
    out(['kb' => export_modules()]);
}
if ($act === 'publish') {
    q('UPDATE modules SET published = ? WHERE id = ?', [empty($b['published']) ? 0 : 1, $mid]);
    out(['kb' => export_modules()]);
}
if ($act === 'delete_module') {
    foreach (q('SELECT stored_name FROM materials WHERE module_id = ? AND stored_name IS NOT NULL', [$mid])->fetchAll(PDO::FETCH_COLUMN) as $f) @unlink("$ROOT/storage/uploads/$cid/$f");
    q('DELETE FROM modules WHERE id = ?', [$mid]);
    out(['kb' => export_modules()]);
}
fail('unknown_action', 404);
