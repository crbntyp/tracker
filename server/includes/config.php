<?php
// Loads .env.php (gitignored, lives on the server) and defines the app config.

error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

$envFile = __DIR__ . '/../.env.php';
if (is_file($envFile)) {
    require_once $envFile;
}

function env(string $key, string $default = ''): string
{
    $value = getenv($key);
    return $value === false ? $default : $value;
}

define('DB_HOST', env('DB_HOST', 'localhost'));
define('DB_NAME', env('DB_NAME', 'trckr'));
define('DB_USER', env('DB_USER', 'trckr_user'));
define('DB_PASSWORD', env('DB_PASSWORD'));

define('GOOGLE_CLIENT_ID', env('GOOGLE_CLIENT_ID'));
define('GOOGLE_CLIENT_SECRET', env('GOOGLE_CLIENT_SECRET'));
define('GOOGLE_REDIRECT_URI', env('GOOGLE_REDIRECT_URI', 'https://crbntyp.com/trckr/auth/google/callback'));

define('BASE_URL', rtrim(env('BASE_URL', '/trckr'), '/'));
define('APP_ENV', env('APP_ENV', 'production'));
