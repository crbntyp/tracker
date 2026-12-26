<?php
// Local only: signs in as the seeded user without Google. This folder is
// mounted by docker-compose.dev.yml and is never part of a build.
require_once '/var/www/html/trckr/includes/app.php';
if (APP_ENV !== 'local') {
    http_response_code(404);
    exit;
}
signIn((int) ($_GET['user'] ?? 1)); // ?user=2 for a second account
header('Location: ' . BASE_URL . '/');
