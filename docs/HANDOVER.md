# Tapi handover: start here

Last updated 14 December 2026.

This page is for a developer joining Tapi. Read it on day one, then the other docs in this folder:

- [CHANGELOG.md](CHANGELOG.md) lists every change, with the errors hit along the way and how each was dealt with.
- [KNOWN-ISSUES.md](KNOWN-ISSUES.md) lists every open bug and gap, with how bad it is and where it was found.
- [reviews/](reviews/) holds code reviews. The latest is the second-eyes pull request review of the accent and audio-import work.
- The project [README](../README.md) covers what the app does, how lessons are written and how audio works.

## What Tapi is

Tapi is a phonics game for children aged 4 to 7. A child drags sound tiles into slots to rebuild a word, hears the sounds blend, and the word comes alive. The lessons follow the UK Letters and Sounds programme: six stages, 42 lessons, 259 practice words, 40 tricky words and 5 stories. Each child plays in a British (UK) or American (US) accent.

It's a static web app (React 18, TypeScript, Vite, Tailwind) that installs as a PWA and works offline. Progress lives in the browser's local storage. There is no server, no accounts and no tracking, and that is deliberate: it's a children's app.

The product owner is Jeannot Akondi. Most of the code so far was written in Claude Code sessions, which is why commits carry a "Co-Authored-By: Claude" line and a session link.

## Where things stand

Working:

- All six stages play end to end in the browser. A Stage 1 lesson was played on an iPhone-sized screen on 13 December with no errors.
- The grown-up area (hold the button for 3 seconds): add a child, placement game, progress page, stage changes, accent, volume, rename and delete.
- 51 automated tests pass (curriculum rules, game rules, progress, audio file names, import rules). `npm run build` succeeds.
- UK and US accents, and an importer for openly licensed word recordings (added 14 December).

Not ready for children yet:

- Audio. Almost nothing is recorded. Each accent needs 802 clips, and the computer-voice stand-in adds an "uh" to sounds like t and p, which breaks blending. This is the biggest blocker.
- Art. Word pictures and avatars are emoji.
- Some content is unverified: the Stage 4 and 5 tricky-word lists, and a few teaching thresholds that were guesses.

The full list is in [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## Running it

You need Node 20 or newer. ffmpeg is only needed for the audio importer.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Useful extras:

- `npm run typecheck` typechecks the app and the scripts without building.
- `npm run audio:manifest` rebuilds `public/audio/manifest.json` after you add recordings.
- `npm run audio:import -- --contact you@example.org --dry-run --limit 20` tries the open-licence importer without downloading. See the README for the full options.
- The grown-up area is at `#/grown-ups` if you don't want to hold the button during development.

## How the code is laid out

- `src/curriculum/english/` holds the lessons. `sounds.ts` is the spelling table, `lessons.ts` holds Stages 1 to 5, `stage0.ts` the listening games and `stories.ts` the stories. A word is written as its tiles: `w('kick', 'k i ck')`.
- `src/curriculum/curriculum.test.ts` is the safety net for content. It checks that every word only uses sounds already taught, that there are no consonant clusters before Stage 4, and so on. Run it after any lesson change.
- `src/engine/` holds the game rules: tiles, stars, review words, the placement game and progress summaries. It has no UI code and is the best-tested part.
- `src/audio/` plays recordings. `files.ts` knows every clip the app needs and where it lives, `player.ts` plays them (or the computer voice), and `openAudio.ts` holds the import rules.
- `src/store/` keeps state in local storage. `store.ts` has the `migrate()` function, which upgrades older saved data. Any change to `Profile` must go through it.
- `src/screens/` holds the screens and `src/components/` the shared pieces.
- `scripts/` holds `build-audio-manifest.mjs`, `import-open-audio.ts` and `make-artifact-page.mjs`.
- `design/stitch/` has the original mock-ups.

Audio files live at `public/audio/<accent>/<set>/<name>.mp3`. The accents are `uk` and `us`, and the sets are `sounds`, `words`, `blends`, `tapi` and `stories`. Credits for imported files are in `public/audio/credits.json`, and the app shows them under "Audio credits" in the grown-up area.

## Teaching rules you must not break

These come from the lesson plan and are the point of the product:

1. Tiles say the letter's sound, never its name.
2. Words split into sound units, so "kick" is k, i, ck.
3. Every rebuilt word ends with blending: slowly, then faster, then the whole word.
4. No timers, no buzzers, nothing lost. A wrong tile bounces back gently.
5. A UK child never hears a US recording, and the other way round.

## Branches, pull requests and deployment

This needs sorting out early, and it's a good first task.

- There is no `main` branch. The GitHub default branch is `claude/great-carson-oebmy8`, which stops at the 25 October work (commit `be43031`).
- The accent and audio-import work is on `claude/optimistic-cerf-rhi6hi` (commits `dbdd513` and `2921c72`). It has been pushed but not merged, and no pull request exists yet.
- No pull request has ever been opened on the repository, and there is no CI. Tests only run when someone runs them.
- Cloudflare: the account has a Worker called `tapi-learning-app`, created from a dashboard template on 13 December. It only answers "Hello world", has no workers.dev address turned on, no custom domain and no bindings. I found no sign it's linked to this repository, but I didn't check Workers Builds. Nothing is deployed anywhere.
- Deploying to workers.dev was tried on 14 December and failed: the API token saved for the cloud session is valid but has no account permissions. Once a token made from Cloudflare's "Edit Cloudflare Workers" template is in place, this deploys the app and turns on its workers.dev address (`tapi-learning-app.<account subdomain>.workers.dev`). It replaces the "Hello world" code:

```bash
npm run build && npx wrangler@4.173.1 deploy --assets dist --name tapi-learning-app --compatibility-date 2026-12-14
```

  On your own computer, run `npx wrangler@4.173.1 login` first. A workers.dev address is public, so anyone with the link can open the app. Cloudflare recommends its newer `cf` CLI, but `cf` needs Vite 7 and Tapi is on Vite 5 (see KNOWN-ISSUES).

Deploying (from 19 December 2026): the Worker is meant to be connected to this repository with Cloudflare Workers Builds, so every push deploys. Settings, in the Cloudflare dashboard under Workers & Pages, tapi-learning-app, Settings, Builds:

- Repository `jeannotakondi/tapi-learning-app`, branch `claude/optimistic-cerf-rhi6hi` (change to `main` once it exists).
- Build command `npm run build`. Deploy command `npx wrangler@4.173.1 deploy --assets dist --name tapi-learning-app --compatibility-date 2026-12-14`. Root directory `/`.

Deploying from a Claude cloud session doesn't work: its network proxy replaces Cloudflare's one-time upload pass with the API token, so the file upload is refused (401).

Suggested setup: create `main` from the reviewed branch and make it the default, protect it, add a GitHub Actions workflow that runs `npm ci`, `npm test` and `npm run build` on every pull request, then decide how to deploy. Cloudflare Workers static assets or Cloudflare Pages would both suit a static PWA.

## Your first week

Day 1. Run the app, play a Stage 1 lesson and open the grown-up area. Read this page, the README and `src/curriculum/english/lessons.ts`.

Day 2. Read [CHANGELOG.md](CHANGELOG.md) and the latest review in [reviews/](reviews/). Run the tests and read `curriculum.test.ts` and `src/engine/`.

Day 3. Sort out branches and CI as described above. Open a pull request for `claude/optimistic-cerf-rhi6hi` and work through the review's blocking items.

Day 4. Pick the top items from [KNOWN-ISSUES.md](KNOWN-ISSUES.md). The small-phone layout bug and the silent save failure are both small, well-contained fixes.

Day 5. Talk to Jeannot about audio, which matters more than any code: who records the sounds, in which accents, and whether the Commons imports are good enough after a listen.

## Accounts and access

No secrets are stored in this repository. You'll need access to:

- GitHub: `jeannotakondi/tapi-learning-app`.
- Cloudflare: Jeannot's account, if you deploy there.
- Wikimedia Commons needs no account. The importer only needs a contact email or web address, which Wikimedia asks automated tools to send.
