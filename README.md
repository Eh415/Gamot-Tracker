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
