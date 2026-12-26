<?php
// PATCH api/settings.php {"weightUnit": "kg" | "lbs" | "st"}

require_once __DIR__ . '/../includes/app.php';

handle(function () {
    $userId = requireUserId();
    if ($_SERVER['REQUEST_METHOD'] !== 'PATCH') {
        jsonError('Method not allowed', 405);
    }
    $unit = jsonBody()['weightUnit'] ?? null;
    if (!in_array($unit, ['kg', 'lbs', 'st'], true)) {
        throw new InvalidArgumentException('Unknown weight unit');
    }
    jsonResponse((new Database())->saveSettings($userId, ['weightUnit' => $unit]));
});
