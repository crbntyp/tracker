# Deployment

From the workspace root: `bash _tools/deploy/deploy.sh trckr`. It builds, copies
`dist/` to `/var/www/crbntyp/trckr/`, sets ownership and checks the live page.

- `.env.php` lives only on the server and in local copies. It is gitignored, and
  the deploy skips it. It sets `DB_*`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URI`, `BASE_URL` and `APP_ENV` with `putenv()`.
- Google's allowed redirect is `https://crbntyp.com/trckr/auth/google/callback`.
- The deploy never deletes, so files from older versions stay on the server.
  `server/.htaccess` redirects the old pages.
- `server/.htaccess` is the one Apache file, for local and production alike.
