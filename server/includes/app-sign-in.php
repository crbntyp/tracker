<?php
// Signing in from the iPhone app.
//
// The app opens auth/google?app=CHALLENGE in the system's sign-in browser. Once
// Google is done, the callback sends the browser to trckr://signed-in with a
// code, and the app swaps that at api/app-sign-in.php for the usual cookie.
// CHALLENGE is the SHA-256 of a secret only the app knows (PKCE), so a code
// that ends up anywhere else is useless.

const APP_COOKIE = 'trckr_oauth_app';
const APP_RETURN = 'trckr://signed-in';
const APP_CODE_SECONDS = 120;

/** The challenge if it looks like one, otherwise null. */
function appChallenge($value): ?string
{
    return is_string($value) && preg_match('/^[A-Za-z0-9_-]{43}$/', $value) ? $value : null;
}

function appCode(int $userId, string $challenge): string
{
    $payload = $userId . '.' . (time() + APP_CODE_SECONDS) . '.' . $challenge;
    return $payload . '.' . hash_hmac('sha256', 'app-code|' . $payload, signingKey());
}

/** The user a code belongs to, or null if it is forged, late or someone else's. */
function userIdFromAppCode(string $code, string $verifier): ?int
{
    $parts = explode('.', $code);
    if (count($parts) !== 4 || !ctype_digit($parts[0]) || !ctype_digit($parts[1])) {
        return null;
    }
    [$id, $expires, $challenge, $signature] = $parts;
    if (!hash_equals(hash_hmac('sha256', "app-code|$id.$expires.$challenge", signingKey()), $signature)) {
        return null;
    }
    $expected = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
    return (int) $expires >= time() && hash_equals($challenge, $expected) ? (int) $id : null;
}
