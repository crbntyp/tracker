<?php
// Google sends the visitor back here with a one-time code.

require_once __DIR__ . '/../includes/app.php';

$challenge = appChallenge($_COOKIE[APP_COOKIE] ?? null);

/** Back to wherever the sign-in started: the website, or the iPhone app. */
function leave(string $query = ''): never
{
    global $challenge;
    header('Location: ' . ($challenge ? APP_RETURN : BASE_URL . '/') . $query);
    exit;
}

/** @return array{0: int, 1: ?array} */
function googleRequest(string $url, array $options): array
{
    $curl = curl_init($url);
    curl_setopt_array($curl, $options + [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    $body = curl_exec($curl);
    return [(int) curl_getinfo($curl, CURLINFO_HTTP_CODE), json_decode((string) $body, true)];
}

$expected = (string) ($_COOKIE[STATE_COOKIE] ?? '');
setAppCookie(STATE_COOKIE, '', time() - 86400);
setAppCookie(APP_COOKIE, '', time() - 86400);

if (isset($_GET['error'])) {
    leave('?signin=cancelled');
}
if ($expected === '' || !hash_equals($expected, (string) ($_GET['state'] ?? '')) || empty($_GET['code'])) {
    leave('?signin=expired');
}

try {
    [$status, $token] = googleRequest('https://oauth2.googleapis.com/token', [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query([
            'code' => $_GET['code'],
            'client_id' => GOOGLE_CLIENT_ID,
            'client_secret' => GOOGLE_CLIENT_SECRET,
            'redirect_uri' => GOOGLE_REDIRECT_URI,
            'grant_type' => 'authorization_code',
        ]),
    ]);
    if ($status !== 200 || empty($token['access_token'])) {
        throw new RuntimeException("Google token exchange returned $status");
    }

    [$status, $profile] = googleRequest('https://www.googleapis.com/oauth2/v2/userinfo', [
        CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token['access_token']],
    ]);
    if ($status !== 200 || empty($profile['id']) || empty($profile['email'])) {
        throw new RuntimeException("Google profile request returned $status");
    }

    $userId = (new Database())->upsertGoogleUser(
        (string) $profile['id'],
        (string) $profile['email'],
        (string) ($profile['name'] ?? ''),
        (string) ($profile['picture'] ?? '')
    );
} catch (Throwable $e) {
    error_log('trckr sign-in: ' . $e->getMessage());
    leave('?signin=failed');
}

if ($challenge) {
    leave('?code=' . rawurlencode(appCode($userId, $challenge)));
}
signIn($userId);
leave();
