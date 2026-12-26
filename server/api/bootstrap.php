<?php
// One request that returns everything the app needs to draw its first screen.

require_once __DIR__ . '/../includes/app.php';

handle(function () {
    $userId = requireUserId();
    $db = new Database();
    $user = $db->userById($userId);
    if (!$user) {
        signOut();
        jsonError('Not signed in', 401);
    }
    jsonResponse([
        'user' => ['name' => $user['name'], 'email' => $user['email'], 'picture' => $user['picture']],
        'settings' => $db->settings($userId),
        'entries' => $db->entries($userId),
    ]);
});
