/* Supabase project settings. The publishable key is safe in the browser:
   row level security decides what it can reach. Never put the secret key here.

   TEST SYSTEM (staging): create a SECOND, empty Supabase project, run the SQL files in it, fill in `staging` below,
   and list your real site address(es) in PROD_HOSTS. Any other address (previews, localhost) then uses the test
   database and shows a "TEST SYSTEM" bar, so it can never touch real patient data.
   While PROD_HOSTS is empty every address uses production, as before. */
const ENV = {
  production: { url: 'https://jgiwsgdldgicfhvfofjt.supabase.co', key: 'sb_publishable_uIg7qX80bZ2DWMn0CFVvfg_mH3sPZio' },
  staging: { url: '', key: '' }
};
const PROD_HOSTS = []; // e.g. ['fchmci-gamot.vercel.app']
const IS_PROD = !PROD_HOSTS.length || PROD_HOSTS.includes(location.hostname);
const SB_URL = (IS_PROD ? ENV.production : ENV.staging).url, SB_KEY = (IS_PROD ? ENV.production : ENV.staging).key;
if (!SB_URL) { document.body.innerHTML = '<p style="font:16px system-ui;padding:32px;max-width:520px">This address is not the live system and no test database is set up, so the app has stopped to protect real patient data. See js/config.js.</p>'; throw new Error('No database configured for this address') }
if (!IS_PROD) document.body.insertAdjacentHTML('afterbegin', '<div id="envbar">TEST SYSTEM · not real patient data</div>');
