<?php
// POST {"code": "...", "verifier": "..."}: the iPhone app's last step. See
// includes/app-sign-in.php.

require_once __DIR__ . '/../includes/app.php';

handle(function () {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        jsonError('Method not allowed', 405);
    }
    $body = jsonBody();
    $code = $body['code'] ?? null;
    $verifier = $body['verifier'] ?? null;
    $userId = is_string($code) && is_string($verifier) ? userIdFromAppCode($code, $verifier) : null;
    if ($userId === null) {
        jsonError('That sign-in has expired', 401);
    }
    signIn($userId);
    jsonResponse(['ok' => true]);
});
