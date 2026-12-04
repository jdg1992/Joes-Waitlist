# Brooklyn Joes Pizza — Host Waitlist

A host-stand waitlist for Brooklyn Joes Pizza. Sign in with one shared PIN, add a party, and text them when a table is free. Phone numbers stay behind the PIN. There is no public guest page.

The list is the same on every phone or tablet that opens this app, because it is stored in a database rather than in one browser.

## Try it on this computer

You do not need an account, an `.env` file, or a hosted database for local use.

1. Install [Node.js 22](https://nodejs.org/) or newer.
2. In this folder, install and start the app:

```bash
npm install
npm run dev
```

3. Open [http://localhost:3000](http://localhost:3000).
4. Enter the demo PIN: **4821**

The first launch creates `data/waitlist.db` and adds three sample parties so you can see the list. That file is the whole database. It is not committed to git.

To start over with the samples again, stop the app, delete `data/waitlist.db`, and start it again.

To start with an empty list, create `.env.local` before the first launch:

```bash
SEED_DEMO=false
```

## What the host does

1. Sign in with the PIN. On a phone, the keypad is enough. The tablet stays signed in for 14 days.
2. Tap **Add party**. Enter a name, a phone number, and the wait you quoted. Quick choices are 10, 15, 20, 30, and 45 minutes, or type another number. Party size is optional. After you add them, **Text them they're on the list** opens Messages with a note that they are on the waitlist and the quoted wait. **Send waitlist text** on the card does the same thing if you skip it.
3. The list runs oldest first. Each card shows the name, phone, quoted wait, the time they were added (New York time), and how long they have actually waited.
4. When the real wait passes the quote, the card turns red and says **Past quote**.
5. Tap **Table ready**. The message is:

   `Hi Sam, your table at Brooklyn Joes Pizza is ready! Please come to the host stand.`

   The name is the guest's first name. **Open Messages** launches the texting app on the host phone with that message filled in. You still press send. This costs nothing and needs no Twilio account.
6. Then tap **Seated** or **Remove**. **Undo** stays on screen for a few seconds if you hit the wrong one.

`Open Messages` only works on a phone or tablet that has a messaging app. A laptop can still run the list; the text button is for the host phone.

Phone numbers are only shown after the PIN. The login page has no guest information, and the site asks search engines not to index it.

## Change the PIN

Create `.env.local` in this folder (it stays off git):

```bash
HOST_PIN=839261
```

Use 4 to 8 digits. Restart `npm run dev`. The demo hint disappears once the PIN is no longer `4821`.

On a public website, also set `AUTH_SECRET`. Without it, production refuses to sign anyone in. Generate one with:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('base64url'))"
```

## Optional: send the text for the host with Twilio

Leave these unset and the app keeps using the phone's Messages app.

When all three are set, **Table ready** and **Text them they're on the list** send through Twilio instead of opening Messages:

```bash
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM_NUMBER=+17185550100
```

`TWILIO_FROM_NUMBER` is your Twilio phone number, with the country code. Restart the app, or redeploy, after changing them. Do not commit these values.

## Put it on the internet

Local data lives only on that computer. To use the same list from the host phone and a tablet, host the app on [Vercel](https://vercel.com) (free hobby plan) and the database on [Turso](https://turso.tech) (free plan). Vercel does not keep a SQLite file between visits, so the database has to live at Turso.

You will create two free accounts. Nothing here requires a credit card for the small host-stand use this app is built for.

### 1. Create the database

Install the Turso CLI, then sign up in the browser:

```bash
curl -sSfL https://get.tur.so/install.sh | bash
turso auth signup
```

On a Mac you can use `brew install tursodatabase/tap/turso` instead of the curl command.

Create a **libSQL** database. Copy this command as-is. Do not add `--tursodb`.

```bash
turso db create brooklyn-joes-waitlist
turso db show brooklyn-joes-waitlist --url
turso db tokens create brooklyn-joes-waitlist
```

Save the URL from `db show` and the token from `db tokens create`. If the command asks how long the token should last, choose no expiration so the host stand does not stop working next month. The token is a secret. Do not put it in git, a screenshot, or the README.

### 2. Create the website

1. Push this project to GitHub if it is not there already.
2. Sign in at [vercel.com](https://vercel.com) and choose **Add New… → Project**.
3. Import this repository. Vercel detects Next.js. Do not change the build command.
4. Open **Environment Variables** and add:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the `libsql://...` URL from `turso db show` |
| `DATABASE_AUTH_TOKEN` | the token from `turso db tokens create` |
| `AUTH_SECRET` | the long random string from the command above |
| `HOST_PIN` | a new 4 to 8 digit PIN |
| `SEED_DEMO` | `true` the first time, if you want the sample parties. `false` if you want an empty list |

`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` work in place of `DATABASE_URL` and `DATABASE_AUTH_TOKEN`, including when Turso's Vercel integration fills them in. Use one pair, not both.

5. Deploy.

### 3. Open it

Visit the Vercel URL, enter the PIN you set, and bookmark it on the host phone and tablet. Add to Home Screen if you want it to open like an app.

Sample parties are added only the first time the new database is empty. Seat or remove them when you are done practicing. They are not added again.

### Twilio on the hosted site

Add the three `TWILIO_*` variables in the Vercel project settings, then redeploy. **Table ready** will send the text itself.

## Environment variables

See `.env.example` for the full list. None of them are required for `npm run dev` on your computer.

| Variable | Required | Purpose |
| --- | --- | --- |
| `HOST_PIN` | Public site | Shared PIN. Defaults to `4821` locally. |
| `AUTH_SECRET` | Public site | Signs the login cookie. |
| `DATABASE_URL` or `TURSO_DATABASE_URL` | Public site | Hosted libSQL URL. Local default is `file:./data/waitlist.db`. |
| `DATABASE_AUTH_TOKEN` or `TURSO_AUTH_TOKEN` | Public site | Token for that database. |
| `SEED_DEMO` | No | `false` skips sample parties on a brand-new database. |
| `TWILIO_ACCOUNT_SID` | No | Turns on automatic texts when the other two Twilio variables are set too. |
| `TWILIO_AUTH_TOKEN` | No | Twilio auth token. |
| `TWILIO_FROM_NUMBER` | No | Twilio number, like `+17185550100`. |

## Checks

```bash
npm test
npm run typecheck
npm run build
```

## If something goes wrong

- **The PIN is rejected five times.** Wait five minutes. The lock is there so someone cannot guess it quickly.
- **Every sign-in fails on Vercel.** `AUTH_SECRET` is missing, or it changed and the old cookie no longer matches. Set the variable, redeploy, and sign in again.
- **The list is empty after a refresh on Vercel, or the page says the database did not open.** `DATABASE_URL` / `TURSO_DATABASE_URL` or the token is missing. Local files are not kept on Vercel.
- **Turso says it cannot connect** and you created the database with `--tursodb`. Create another database without that flag and use the new URL and token.
- **Open Messages does nothing.** Use the host phone. A computer without a texting app cannot send the `sms:` link.
- **A party came back after you removed them.** Undo puts them back for a few seconds. After that, seated and removed parties are deleted about an hour later. They are not shown on the list in the meantime.
