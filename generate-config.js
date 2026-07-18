// Runs at Vercel build time. Turns SUPABASE_URL and SUPABASE_ANON_KEY
// (set as Environment Variables in the Vercel project settings) into the
// config.js file the browser actually loads. Locally, config.js is just
// kept as a plain gitignored file instead — this script isn't needed there.
const fs = require('fs');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;

if (!url || !key) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables.\n' +
    'Set them in Vercel: Project Settings -> Environment Variables.'
  );
  process.exit(1);
}

const contents =
  `window.SUPABASE_URL = ${JSON.stringify(url)};\n` +
  `window.SUPABASE_ANON_KEY = ${JSON.stringify(key)};\n`;

fs.writeFileSync('config.js', contents);
console.log('config.js generated from environment variables.');
