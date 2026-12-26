<?php
// PATCH api/entries.php?date=YYYY-MM-DD with only the fields that changed.

require_once __DIR__ . '/../includes/app.php';

handle(function () {
    $userId = requireUserId();
    if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
        jsonError('Method not allowed', 405);
    }
    $date = validDate($_GET['date'] ?? null);
    jsonResponse((new Database())->patchEntry($userId, $date, validEntryChanges(jsonBody())));
});
