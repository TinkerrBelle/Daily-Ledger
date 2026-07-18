# Tinx Daily Ledger

A small income tracker: log daily income (including zero-earning days), see
weekly/monthly/overall totals, and fund a list of goals in order — the
first goal fills up before the next one starts drawing from your savings.

This version stores everything in Supabase (a hosted Postgres database)
instead of the browser, so your figures persist across devices and don't
disappear if you clear site data. It's locked behind a sign-in, so the
data is private to your account, not open to anyone who finds the URL.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com), sign in, and create a new project.
2. Once it's ready, open **SQL Editor** in the left sidebar, paste in the
   contents of `supabase-schema.sql` from this folder, and click **Run**.
   This creates the `entries` and `goals` tables.
3. Go to **Project Settings -> API**. Copy:
   - **Project URL**
   - **anon public** key
4. (Optional but recommended for a single-user tool) Go to
   **Authentication -> Providers -> Email** and turn **off** "Confirm
   email". This lets your one account sign in immediately after you
   create it, instead of waiting on a confirmation email. Leave it on
   if you'd rather have that extra step.

## 2. Connect the app locally

Copy the example config and fill in your real values:

```bash
cp config.example.js config.js
```

Then open `config.js` and replace the two placeholders:

```js
window.SUPABASE_URL = "https://xxxxxxxx.supabase.co";
window.SUPABASE_ANON_KEY = "eyJ...";
```

`config.js` is listed in `.gitignore`, so it never gets committed — only
`config.example.js` (with placeholder values) goes to GitHub.

That's it locally — you can open `index.html` directly in a browser (or run
any static file server) and it will already be talking to your database.

## 2a. Create your account

The first time you open the app, use the "Create account" button with the
email and password you want to sign in with going forward. That's your one
and only account — the database is locked to it via Row Level Security, so
no one else can read or write your entries or goals, even if they have
your site's URL and anon key. Use "Sign in" every time after that.

## 3. Push to GitHub

From inside the `income-ledger-app` folder:

```bash
git init
git add .
git commit -m "Initial commit"
```

`config.js` won't be included — check with `git status` and you should see
it's not listed (only `config.example.js` should show up).

Then create a new, empty repo on GitHub (no README/license, so it stays
empty), and push:

```bash
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git branch -M main
git push -u origin main
```

## 4. Deploy to Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import that GitHub repo.
2. Before deploying, open **Environment Variables** and add:
   - `SUPABASE_URL` → your Project URL
   - `SUPABASE_ANON_KEY` → your anon public key
3. Deploy.

Vercel will run `npm run build`, which runs `generate-config.js` — a small
script that writes a real `config.js` from those environment variables
right before your site goes live. Your actual keys never touch GitHub;
they only exist in Vercel's environment variable settings and in the
generated file on the server. (`vercel.json` and `package.json` in this
folder are what make that build step happen automatically — no setup
needed beyond adding the two variables above.)

If you ever change your Supabase project, just update the two environment
variables in Vercel and redeploy — no code changes needed.

## Notes

- The SQL policies restrict every row to `auth.uid() = user_id`, so your
  entries and goals are private to your signed-in account.
- Goals can be reordered by dragging a card — the new order is saved to
  the database immediately, and funding always flows top to bottom (the
  top goal fills first, then the next).
- Weekly total = income dated from this Monday onward. Monthly total =
  income dated from the 1st of this month onward. Grand total = everything.
