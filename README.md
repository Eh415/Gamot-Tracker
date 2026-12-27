# Medication Tracking and Monitoring System
First Cabuyao Hospital and Medical Center Inc. · Pharmacy Department

A static web app (no build step) backed by Supabase for login, database and private file storage.

## Files
- `index.html`: page shell
- `css/styles.css`, `css/brand.css`: styling and logo watermark
- `js/config.js`: Supabase project URL and **publishable** key (safe in the browser)
- `js/data.js`: loads data from Supabase and syncs changes back
- `js/app.js`: application logic
- `js/assets.js`: hospital logo for PDFs and dispensing slips
- `robots.txt`: asks search engines not to index the site

## Never put in this folder
The Supabase **secret** key (`sb_secret_...`). It bypasses all security. Rotate it if it was ever shared.

## Supabase setup (once)
1. SQL Editor: run `schema.sql`, then `patch-1.sql` (keep both files outside this folder).
2. Authentication > Users > Add user: `admin@fchmci.local` + password, tick Auto Confirm User.
3. SQL Editor: insert the matching row into `public.profiles` (role `admin`).
4. Create a `staff` account the same way for daily pharmacy work (only `staff` can register patients and medications).
5. Authentication > URL Configuration: set the Site URL to the deployed address.

Usernames map to `username@fchmci.local`. Each new user needs an Auth user and a `profiles` row.

## Deploy
Vercel: import the repo, Framework Preset "Other", no build command. Use HTTPS (the camera needs it).

## Security notes
- Row level security in Supabase decides who can read and write. Do not disable it.
- Use strong passwords and change any test passwords before real patient data goes in.

## Inventory
Run `patch-2.sql` once (after schema.sql and patch-1.sql) before deploying this version. Staff add items and receive stock; dispensing deducts stock automatically when the medicine name and strength match an inventory item.

Run `patch-3.sql` once after patch-2.sql: it lets each medication point at an inventory item.

## Setup for version 4 (run once, in order)
1. SQL Editor: run `patch-4.sql` (record numbers from the server, stock can never go below zero).
2. Edge function for in-app accounts: Supabase dashboard > Edge Functions > create a function named `admin-users` in the editor, paste `supabase/functions/admin-users/index.ts`, keep "Verify JWT" on, Deploy. Until this is deployed, Add user and Reset password show an error.
3. Deploy the site. Administrators now see Add user, Reset password and Download backup on the Users page.

Staff who forget a password cannot reset it by email (accounts use @fchmci.local addresses). An administrator resets it from Users > Reset password.

## Backups
Users > Download backup saves every table as one JSON file (photos are not included). Do this on a schedule and store the files securely. Also check which automatic backups your Supabase plan includes (Dashboard > Database > Backups).

## Test system (staging) and tests
- Create a second, empty Supabase project, run the SQL files there, fill `staging` in `js/config.js` and list your real site address in `PROD_HOSTS`. Every other address then uses the test database and shows a TEST SYSTEM bar.
- Automated checks: `cd tests && npm install && npm test`. Run them before deploying any change.
