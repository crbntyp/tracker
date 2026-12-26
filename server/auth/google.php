<?php
// Sends the visitor to Google to sign in.

require_once __DIR__ . '/../includes/app.php';

$challenge = appChallenge($_GET['app'] ?? null);

// Google always returns to the host in GOOGLE_REDIRECT_URI. Start from that same
// host (not www), or the state cookie set below would not come back with it.
$home = parse_url(GOOGLE_REDIRECT_URI);
$homeHost = ($home['host'] ?? '') . (isset($home['port']) ? ':' . $home['port'] : '');
if ($homeHost !== '' && strcasecmp($_SERVER['HTTP_HOST'] ?? '', $homeHost) !== 0) {
    header('Location: ' . $home['scheme'] . '://' . $homeHost . BASE_URL . '/auth/google' . ($challenge ? "?app=$challenge" : ''));
    exit;
}

// Random value that must come back unchanged, so nobody can finish a sign-in
// they didn't start.
$state = bin2hex(random_bytes(16));
setAppCookie(STATE_COOKIE, $state, time() + 600);
// Set or cleared every time, so a website sign-in never ends up in the app.
setAppCookie(APP_COOKIE, $challenge ?? '', $challenge ? time() + 600 : time() - 86400);

header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . http_build_query([
    'client_id' => GOOGLE_CLIENT_ID,
    'redirect_uri' => GOOGLE_REDIRECT_URI,
    'response_type' => 'code',
    'scope' => 'openid profile email',
    'access_type' => 'online',
    'prompt' => 'select_account',
    'state' => $state,
]));
