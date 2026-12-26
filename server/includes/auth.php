<?php
// Sign-in state lives in one signed cookie, not in a PHP session.
//
// Why not $_SESSION: the VPS clears idle sessions after 24 minutes, which meant
// a Google login almost every visit. Its session store and PHPSESSID cookie are
// also shared by every PHP app on crbntyp.com, so a trckr login could be read
// as a login to another app. Do not go back to sessions here.

const AUTH_COOKIE = 'trckr_auth';
const STATE_COOKIE = 'trckr_oauth_state';
const AUTH_DAYS = 90;

function signingKey(): string
{
    if (GOOGLE_CLIENT_SECRET === '') {
        throw new RuntimeException('GOOGLE_CLIENT_SECRET is not set, cannot sign cookies');
    }
    return hash_hmac('sha256', 'trckr-auth-cookie-v1', GOOGLE_CLIENT_SECRET, true);
}

function setAppCookie(string $name, string $value, int $expires): void
{
    setcookie($name, $value, [
        'expires' => $expires,
        'path' => BASE_URL . '/',
        'secure' => APP_ENV === 'production',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function signIn(int $userId): void
{
    $expires = time() + AUTH_DAYS * 86400;
    $payload = $userId . '.' . $expires;
    setAppCookie(AUTH_COOKIE, $payload . '.' . hash_hmac('sha256', $payload, signingKey()), $expires);
}

function signOut(): void
{
    setAppCookie(AUTH_COOKIE, '', time() - 86400);
}

/** The signed-in user's id, or null. Tops the cookie up once a day of use. */
function currentUserId(): ?int
{
    $parts = explode('.', (string) ($_COOKIE[AUTH_COOKIE] ?? ''));
    if (count($parts) !== 3 || !ctype_digit($parts[0]) || !ctype_digit($parts[1])) {
        return null;
    }
    [$id, $expires, $signature] = $parts;
    if (!hash_equals(hash_hmac('sha256', "$id.$expires", signingKey()), $signature)) {
        return null;
    }
    if ((int) $expires < time()) {
        return null;
    }
    if ((int) $expires < time() + (AUTH_DAYS - 1) * 86400) {
        signIn((int) $id);
    }
    return (int) $id;
}

function requireUserId(): int
{
    $id = currentUserId();
    if ($id === null) {
        jsonError('Not signed in', 401);
    }
    return $id;
}
