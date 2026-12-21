<?php
// Join codes for sections. Used by api/sections.php and database/setup.php.

// Six characters without look-alikes (no 0/O, 1/I/L), so a code can be read out or copied from the board.
function new_join_code() {
    $abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    do {
        $c = '';
        for ($i = 0; $i < 6; $i++) $c .= $abc[random_int(0, strlen($abc) - 1)];
    } while (q('SELECT 1 FROM sections WHERE join_code = ?', [$c])->fetch());
    return $c;
}
