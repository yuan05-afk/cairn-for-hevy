# Cairn for Hevy

**Weights are places. Leave something at one. Only someone who lifts it can pick it up.**

A cairn is the pile of stones hikers leave on a mountain so the next person knows someone was here. Cairn does that for the barbell. Every weight on the main lifts has a book: your [Hevy](https://www.hevyapp.com) log shows you lifted it, the book opens, you read what earlier people wrote, and you sign. You can also leave a sealed letter at a weight for one person, or for yourself.

Cairn is an independent companion. Hevy does not make, run or endorse it.

## The rule everything rests on

You have been to a weight when a set of that lift has at least one finished rep at that weight or more. [`src/lib/reach.ts`](src/lib/reach.ts) is the whole rule, and [`tests/reach.test.ts`](tests/reach.test.ts) is every odd case we could think of: missed reps, kilos and pounds, dumbbells, assisted and weighted pull-ups, custom exercises that borrow a name, typing slips, edited and deleted workouts.

## What keeps a letter shut

1. The text is encrypted (AES-256-GCM, one key per letter) before it reaches the database.
2. The site's database login can only read a letter through a [row rule](db/001_init.sql) that checks the recipient's own log. A bug in a page cannot get around it.
3. The part of the server that talks to Hevy has no right to read letters at all.
4. The browser receives nothing but "sealed" until the rule agrees. The browser test watches the network to prove it.

The sender cannot read it back either, and learns that it was opened only if the reader says so.

## Privacy

Cairn asks Hevy for `read-workout` and `read-profile`, and never writes. From each workout it keeps the highest place it proves for each lift. No analytics, no statistics across people, no AI, no rankings, no reminders. Disconnecting deletes Hevy data at once.

## Run it

Needs Node 22 and pnpm. No Hevy account needed: development uses a stand-in for Hevy with made-up people, and a real PostgreSQL that lives in `.dev/`.

```sh
pnpm install
pnpm dev                 # site on 4200, stand-in Hevy on 4201, database on 4205
pnpm test                # rules, letters, sign-in, sync, books (own database on 4206)
pnpm exec playwright install chromium-headless-shell
pnpm test:e2e            # two people in two browsers; needs `pnpm dev` running
```

To use the real Hevy, copy `.env.example` to `.env.local`, fill in your OAuth app, and run `pnpm dev --real-hevy`.

## Put it online

1. Make a PostgreSQL 16+ database. Set `OWNER_DATABASE_URL` and `APP_DATABASE_PASSWORD`, then run `pnpm db:migrate`. It creates the limited login `cairn_app`.
2. Set everything in `.env.example` on the host. `DATABASE_URL` is the `cairn_app` login, never the owner.
3. In your Hevy app, enter `https://YOUR-SITE/connect/back` and the webhook `https://YOUR-SITE/api/hevy`.
4. `vercel.json` runs `/api/daily` once a day.

## Made with

Next.js and PostgreSQL.

The plates, stones, book, envelope and wax are our own 3D models. [`art/`](art) holds the Blender scripts that make them and the step that turns the renders into the small files in `public/art`.

Photos, both CC0 from Wikimedia Commons: [Ski](https://commons.wikimedia.org/wiki/File:Ski_(Unsplash).jpg) by Tomo Nogi, and [Cape Town foggy sunset](https://commons.wikimedia.org/wiki/File:Cape_Town_foggy_sunset_(Unsplash).jpg) by David East.

Type: Mona Sans, La Belle Aurore and Square Peg under the SIL Open Font License, and Homemade Apple under the Apache License 2.0.
