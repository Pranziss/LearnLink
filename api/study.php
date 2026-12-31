<?php
// Quiz questions, flashcards and summary points a teacher removed. Node makes the study tools (study.js) and leaves these
// out for students; server.js reads the list again after every change here.
//   GET  ?action=hidden         Node only (RELOAD_KEY): every removed item, as [course id, item id]
//   POST ?action=hide | show    the course's teacher or the admin: {course_id, item, kind, text}
require __DIR__ . '/_boot.php';
$act = $_GET['action'] ?? '';

if ($act === 'hidden') {
    if (!env('RELOAD_KEY') || !hash_equals(env('RELOAD_KEY'), $_SERVER['HTTP_X_RELOAD_KEY'] ?? '')) fail('forbidden', 403);
    out(['hidden' => q('SELECT course_id, item FROM study_hidden')->fetchAll(PDO::FETCH_NUM)]);
}

if ($act === 'hide' || $act === 'show') {
    $u = need('faculty', 'admin');
    $b = body();
    $cid = (string)($b['course_id'] ?? ''); $item = (string)($b['item'] ?? '');
    $what = ['quiz' => 'quiz question', 'cards' => 'flashcard', 'summary' => 'summary point'][$b['kind'] ?? ''] ?? null;
    if (!$what || !preg_match('/^[0-9a-f]{40}$/', $item)) fail('bad_item');
    $course = q('SELECT name FROM courses WHERE id = ?', [$cid])->fetchColumn();
    if ($course === false) fail('not_found', 404);
    if (!can_manage($u, $cid)) fail('forbidden', 403);
    $n = $act === 'hide'
        ? q('INSERT IGNORE INTO study_hidden (course_id, item, hidden_by) VALUES (?,?,?)', [$cid, $item, $u['id']])->rowCount()
        : q('DELETE FROM study_hidden WHERE course_id = ? AND item = ?', [$cid, $item])->rowCount();
    if ($n) audit($u, ($act === 'hide' ? 'Removed' : 'Put back') . " a $what in $course: " . trim((string)($b['text'] ?? '')));
    out(['ok' => true]);
}
fail('unknown_action', 404);
