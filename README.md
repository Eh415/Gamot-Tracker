# Medication Tracking and Monitoring System
First Cabuyao Hospital and Medical Center Inc. · Pharmacy Department

A static web app: no build step and no server code.

## Files
- `index.html`: page shell
- `css/styles.css`: all styling (design tokens, layout, components, print)
- `css/brand.css`: hospital logo mark used as the watermark
- `js/app.js`: application logic
- `js/assets.js`: hospital logo used in PDFs and dispensing slips
- `robots.txt`: asks search engines not to index the site

## Run it locally
Open `index.html` in a browser. Or, from this folder: `python -m http.server 8000`, then visit http://localhost:8000

## Put it on the web
Upload the whole folder to any static host:
- Netlify: drag the folder onto https://app.netlify.com/drop
- GitHub Pages, Cloudflare Pages or Vercel: push the folder to a repo and enable hosting
- The hospital's own server: copy the folder into the web root (nginx, Apache or IIS)

Use HTTPS. The camera (ID capture) only works on https:// or localhost.

## Before real patient data goes in
- Data is stored in each browser's local storage. Another computer will not see it, and clearing the browser erases it.
- Login and roles are checked in the browser only. They are not real security.
- Change the default passwords on the Users page before anyone else uses it.
- For several computers, real security and backups, the app needs a database and server. This version does not have one.
