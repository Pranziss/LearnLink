<?php
// AI settings the admin chooses on the AI settings page: the match level (1 very loose .. 5 very strict, 3 = Balanced)
// and whether general answers are allowed when no module matches. Kept in the settings table.
//   GET  ?action=get   anyone (Node reads it for every student's answers; nothing secret in it)
//   POST ?action=save  admin only: {level, general}. Recorded in the audit log, then Node is told to read it again.
require __DIR__ . '/_boot.php';

const AI_LEVELS = ['Very loose', 'Loose', 'Balanced', 'Strict', 'Very strict'];

function ai_settings() {
    $s = ['level' => 3, 'general' => true];
    foreach (q('SELECT k, v FROM settings WHERE k IN ("ai_level", "ai_general")')->fetchAll() as $r) {
        if ($r['k'] === 'ai_level') $s['level'] = max(1, min(5, (int)$r['v']));
        if ($r['k'] === 'ai_general') $s['general'] = $r['v'] === '1';
    }
    return $s;
}

$act = $_GET['action'] ?? 'get';

if ($act === 'get') out(ai_settings());

if ($act === 'save') {
    $u = need('admin');
    $b = body();
    $lv = (int)($b['level'] ?? 0);
    if ($lv < 1 || $lv > 5) fail('bad_level');
    $gen = !empty($b['general']);
    $old = ai_settings();
    q('INSERT INTO settings (k, v) VALUES ("ai_level", ?), ("ai_general", ?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [(string)$lv, $gen ? '1' : '0']);
    if ($old['level'] !== $lv || $old['general'] !== $gen)
        audit($u, 'Changed AI settings: match level ' . AI_LEVELS[$lv - 1] . ', general answers ' . ($gen ? 'on' : 'off'));
    // Tell Node to use the new settings now (otherwise it reads them again within 5 minutes).
    $ctx = stream_context_create(['http' => ['method' => 'POST', 'timeout' => 1, 'ignore_errors' => true, 'header' => "x-reload-key: " . env('RELOAD_KEY') . "\r\nContent-Length: 0\r\n"]]);
    @file_get_contents(rtrim(env('NODE_URL', 'http://127.0.0.1:3000'), '/') . '/api/notify?what=settings', false, $ctx);
    out(ai_settings());
}

fail('unknown_action');
