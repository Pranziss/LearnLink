<?php
// Sections (3A, 3B, ...) of a course, and the students in them. A student joins with the section's code.
// Who may see a course is decided in one place: student_course_ids() in _boot.php.
require __DIR__ . '/_boot.php';
require __DIR__ . '/_sections.php';
$act = $_GET['action'] ?? 'list';
$u = need();
$b = body();

/* ---------- students ---------- */
if ($act === 'join') {
    if ($u['role'] !== 'student') fail('forbidden', 403);
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string)($b['code'] ?? '')));
    $s = q('SELECT s.id, s.name, s.open, s.course_id, c.name AS course FROM sections s JOIN courses c ON c.id = s.course_id WHERE s.join_code = ?', [$code])->fetch();
    if (!$s) { usleep(500000); fail('bad_code', 404); }                          // slows down guessing
    if (q('SELECT 1 FROM enrollments e JOIN sections s ON s.id = e.section_id WHERE e.user_id = ? AND s.course_id = ?', [$u['id'], $s['course_id']])->fetch()) fail('already_joined', 409, ['course_id' => $s['course_id']]);
    if (!$s['open']) fail('join_closed', 403);
    q('INSERT IGNORE INTO enrollments (section_id, user_id, source) VALUES (?,?,"code")', [$s['id'], $u['id']]);
    out(['course_id' => $s['course_id'], 'course' => $s['course'], 'section' => $s['name']], 201);
}

/* ---------- teachers (their own courses) and the admin ---------- */
if ($u['role'] === 'student') fail('forbidden', 403);

function section_name($b) {
    $n = trim(preg_replace('/\s+/', ' ', (string)($b['name'] ?? '')));
    if ($n === '' || mb_strlen($n) > 40) fail('bad_name');
    return $n;
}
function name_taken($courseId, $name, $notId = 0) {
    return (bool)q('SELECT 1 FROM sections WHERE course_id = ? AND name = ? AND id <> ?', [$courseId, $name, $notId])->fetch();
}

if ($act === 'list') {
    $cid = $_GET['course_id'] ?? '';
    if (!can_manage($u, $cid)) fail('forbidden', 403);
    $secs = q('SELECT id, name, join_code, open FROM sections WHERE course_id = ? ORDER BY name', [$cid])->fetchAll();
    foreach ($secs as &$s) {
        $s['open'] = (bool)$s['open'];
        $s['students'] = q('SELECT x.id, x.name, x.student_id, x.program, x.year_level, e.created_at FROM enrollments e JOIN users x ON x.id = e.user_id WHERE e.section_id = ? ORDER BY x.name', [$s['id']])->fetchAll();
    }
    out(['sections' => $secs, 'on_class_list' => (int)q('SELECT COUNT(*) FROM classroom_roster WHERE course_id = ?', [$cid])->fetchColumn()]);
}
if ($act === 'add') {
    $cid = $b['course_id'] ?? '';
    if (!can_manage($u, $cid) || !q('SELECT 1 FROM courses WHERE id = ?', [$cid])->fetch()) fail('forbidden', 403);
    $n = section_name($b);
    if (name_taken($cid, $n)) fail('name_taken', 409);
    q('INSERT INTO sections (course_id, name, join_code) VALUES (?,?,?)', [$cid, $n, new_join_code()]);
    out(['id' => (int)db()->lastInsertId()], 201);
}

// the rest work on one existing section
$s = q('SELECT s.id, s.name, s.course_id, c.name AS course FROM sections s JOIN courses c ON c.id = s.course_id WHERE s.id = ?', [(int)($b['section_id'] ?? 0)])->fetch();
if (!$s) fail('not_found', 404);
if (!can_manage($u, $s['course_id'])) fail('forbidden', 403);

if ($act === 'rename') {
    $n = section_name($b);
    if (name_taken($s['course_id'], $n, $s['id'])) fail('name_taken', 409);
    q('UPDATE sections SET name = ? WHERE id = ?', [$n, $s['id']]);
    out(['ok' => true]);
}
if ($act === 'new_code') {
    $c = new_join_code();
    q('UPDATE sections SET join_code = ? WHERE id = ?', [$c, $s['id']]);
    out(['join_code' => $c]);
}
if ($act === 'open') {
    q('UPDATE sections SET open = ? WHERE id = ?', [empty($b['open']) ? 0 : 1, $s['id']]);
    out(['ok' => true]);
}
if ($act === 'remove_student') {
    $n = q('DELETE FROM enrollments WHERE section_id = ? AND user_id = ?', [$s['id'], (int)($b['user_id'] ?? 0)])->rowCount();
    if ($n) audit($u, "Removed a student from {$s['course']} {$s['name']}");
    out(['ok' => true]);
}
if ($act === 'delete') {
    q('DELETE FROM sections WHERE id = ?', [$s['id']]);                           // its enrollments go with it; chats stay
    audit($u, "Deleted section {$s['name']} of {$s['course']}");
    out(['ok' => true]);
}
fail('unknown_action', 404);
