# trckr

Log your weight, see where it's heading. One screen, styled as a muscle car's
dash: a strip speedometer to weigh in, the trend under it, then the optional rest of the day (steps, gym,
supplements, food, diary) and a calendar.

Live at https://crbntyp.com/trckr/

## Run it

Needs Docker and Node 22.

```bash
npm install
npm run backend   # PHP + MySQL in Docker, on 127.0.0.1:8011
npm run seed      # a made-up year of entries for test user 1
npm run dev       # http://127.0.0.1:5184/trckr/
```

Choose "Local test user" on the sign-in screen. Google isn't needed locally.

## Layout

| Folder | What |
|---|---|
| `app/` | React 19 + TypeScript front end, built by Vite |
| `app/lib/` | Units, dates, trend maths, food. Tested by `npm test` |
| `server/` | PHP 8.3 API and Google sign-in, copied into `dist/` by the build |
| `dev/` | Local-only PHP container and test sign-in. Never built or deployed |
| `database/` | Schema, dev seed, old migrations |

The app runs at `/trckr/` in dev and in production, so one `.htaccess` fits both.

## Things to know

- **Sign-in is a signed 90-day cookie, not a PHP session.** The server deletes
  idle sessions after 24 minutes and shares them between every app on the
  domain. The key comes from `GOOGLE_CLIENT_SECRET`, so changing that secret
  signs everyone out.
- **Weights are stored in kilograms.** Pounds and stone are display only.
- **The trend smooths by time, not by number of readings**, and the line breaks
  after 28 days without one.
- **The cars are on purpose.** Jonny asked for them, so the usual house rule against
  vehicles doesn't apply here. One a day, from `app/assets/cars/`, made with
  `_tools/kie`. The full-size originals are in `art/`, which git ignores.
- A save sends only the fields that changed. `null` clears a field.
- Food barcodes come from Open Food Facts (ODbL), so its credit has to stay.

## Deploy

`_tools/deploy/deploy.sh trckr` from the workspace root. `.env.php` lives only on
the server.
