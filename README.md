# Mbook

Short-video social app (feed, likes, comments, saves, follows, notifications, uploads).

- **Web:** https://edmondmeidani-jpg.github.io/mbook/ (works on Android, iPhone and computers)
- **Android:** https://github.com/edmondmeidani-jpg/mbook/releases/latest/download/Mbook.apk

## Structure
- `web/` – the app (HTML, CSS, JavaScript; Supabase for accounts, data and video storage)
- `supabase/schema.sql` – database, security rules and storage (run once in Supabase → SQL Editor)
- `android/` – Android app that opens Mbook full screen, with video upload
- `.github/workflows/build.yml` – publishes the web app to GitHub Pages and builds the APK

## Setup
1. Supabase → New project → SQL Editor → paste `supabase/schema.sql` → Run.
2. Put the Project URL and the anon / publishable key in `web/js/config.js`.
3. Supabase → Authentication → URL Configuration → Site URL: `https://edmondmeidani-jpg.github.io/mbook/`.

## Version 2
Run `supabase/schema2.sql` once in Supabase → SQL Editor (after `schema.sql`). It adds coins & gifts, private messages,
LIVE, the market and the friend finder (location shared only between people who follow each other, rounded to ~100 m).
