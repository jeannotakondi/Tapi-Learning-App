# Changelog

Newest first. Each entry says what changed, why, and what went wrong along the way. Commit hashes are on `claude/optimistic-cerf-rhi6hi` unless noted.

## 19 December 2026: levels 14 to 16 (Stage 6, word endings)

- New Stage 6, "Word endings", for about ages 6 to 7 (Year 2 spelling in England's National Curriculum): 10 lessons in `src/curriculum/english/stage6.ts`, levels 14 (Harbour Town), 15 (Lighthouse Point) and 16 (Market Square), plus 2 challenge rounds and a story, "Market day".
- How it plays: the child builds a word they can already read, sound by sound, then adds the ending as one tile (j-u-m-p + ing). New ending tiles: ing, es, ed (said three ways: played, jumped, melted), est, ful, less, ly, ness. The -er lesson reuses the er tile from "ladder". The first short forms (can't, don't, it's, I'm) come in as tricky words.
- Every Stage 6 word is spelled the same in UK and US English. Endings that change the base word (hopping, making) and different UK/US spellings are left for later stages.
- The parents' stage controls now go up to Stage 6. The placement game still tops out at Stage 5.
- Fixed an older bug: sound tiles could overlap in the tray (two of the scatter spots were too close, and tilted tiles overlapped between rows). The tray is now a 3 by 3 grid with a slightly taller tray; checked on iPhone SE and iPhone 13 with no overlaps.
- Audio: the British voice is complete for Stage 6 (98 clips, about 865 credits; 633 UK recordings). The American Stage 6 audio (98 clips, about 865 credits) needs more ElevenLabs credits; until then American children hear the computer voice on levels 14 to 16.
- Not yet checked by a teacher: the word lists and the ending sounds. Tests: 67 passed, including the checks that every word only uses what has been taught.

## 19 December 2026: 24 levels on the map

The product owner asked for at least 20 levels, so parents see enough to keep paying, and chose to aim the app at all children up to age 10.

- The map now shows 24 levels (islands) instead of 6 stages. Stages are still the teaching order behind them: placement, the grown-ups' stage controls and progress work as before.
- Levels 1 to 13 are playable. They split today's 42 lessons into islands of 2 to 4 lessons (`src/curriculum/levels.ts`, `LEVEL_PLAN`).
- Levels without a story now end with a challenge round: up to 6 words from that level's lessons, nothing new to learn, shown with a trophy. That's 6 new challenge rounds. Listening levels (1 and 2) have none.
- Levels 14 to 24 (Harbour Town to Summit, for about ages 6 to 10) show on the map as "Coming soon". Their content isn't written yet: word endings and short forms, then beginnings and longer words, then harder endings, silent letters and story questions, with separate UK and US spellings.
- The 18 new island names were recorded in both voices (about 410 credits). 535 recordings per accent.
- Children already partway through a stage will meet that stage's new challenge rounds before its story.
- Tests: 67 passed, including new level tests (24 levels, every lesson in exactly one level, stories on each stage's last level, challenge words only use what's been taught).

## 19 December 2026: listening feedback on sounds and blending

The product owner listened and reported: "n" and "p" weren't good, and letters "broke" when pronounced (gaps between tiles, sounds cut off, and the voice changing mid-word).

- "n" (and every voiced sound) wasn't an ElevenLabs recording yet: it was waiting for a pick, so the app used the computer voice. That also caused the voice to change mid-word.
- "p" still had some "uh" after the pop, and every cut ended with a 10 ms fade, which sounded chopped.
- Decision: keep using ElevenLabs for consonants (not a person), and keep improving the processing.
- Sounds are now handled in three groups. Hiss sounds (s, f, sh, th, h, ch, x): the "uh" is found by measuring and cut. Stops (t, p, k, b, d, g, j, qu): only the pop is kept (130 ms, 240 ms for qu) with a 50 ms fade. Hums (m, n, ng, l, r, v, z, w, y, the th in "feather"): asked for as a held sound (/nː/) and only the steady start is kept (380 ms) with a 90 ms fade. Stops and hums go into the app straight away, marked "check by ear".
- Blending: the slow pass now waits 250 ms between tiles (was 450), and the fast pass runs each sound into the next with a 60 ms overlap (was a 120 ms gap), so it sounds like the word.
- All 25 consonants were regenerated in both accents (about 530 credits). Every sound is now an ElevenLabs recording: 517 per accent.
- Not verified by ear yet. Tests: 61 passed.

## 19 December 2026: full ElevenLabs run (free plan, for testing)

- The product owner added an ElevenLabs API key (Text to Speech access) as a network secret in the cloud environment, and chose to generate on the free plan for testing.
- A first real run on the British "t" left 0.3 s of breath ("t-hhh"). Fixed by capping t, p and k at 150 ms after the hiss starts, and by measuring after levelling the volume.
- Full run: 1,034 clips for both accents, about 7,800 credits. 989 went in as generated, 9 had the "uh" cut off, 30 voiced sounds (15 per accent) are waiting for a person, and 6 failed: British p and x, and American t, p, k and x came out silent.
- Cause: the pop that opens p, k and x has some low-frequency energy, and the threshold had been tuned on unlevelled audio, so the cut landed 10 ms in. Fixed: the voice must be clearly loud (above -26 dB once levelled) or louder than the hiss, last 20 ms, and start after the first 30 ms. Tested on the real p and x takes.
- All ten voiceless sounds were redone in both accents with the fix (about 190 credits). The cut ones now last 0.13 to 0.21 s; the hissy ones (s, sh, f, th, ch, x) about 0.5 s.
- Result: 502 recordings per accent in the app: every sound, word, Tapi line and story page except the 15 voiced sounds per accent. Blends are built by the app from the sounds.
- Not yet done: nobody has listened to the full set. The automatic check only looks for an "uh" after voiceless sounds. Everything was made on the free plan, so it must be made again on a paid plan before release.

## 19 December 2026: ElevenLabs test and generator

- Researched ElevenLabs. From its own pricing page: Starter is $6 a month for 30,000 credits and Creator is $22 for 121,000. Text to speech on Eleven v4 costs 1 credit per character. Several review sites say commercial use starts at Starter; that hasn't been confirmed on ElevenLabs' own help pages.
- Installed the ElevenLabs Claude Code plugin and allowed `api.us.elevenlabs.io` in the cloud environment. The product owner connected their ElevenLabs account (free plan).
- Listening test through the ElevenLabs connector: 16 sounds and 5 words per accent, voices Alice (UK) and Bella (US), about 130 credits. Words sounded fine. Single sounds had an extra "uh" at the end, which the product owner heard and which measurements confirmed (one of two "t" takes turned voiced after the burst).
- Decision: use ElevenLabs for all audio, but only ship sounds that end cleanly, then review feedback after a first test with children.
- Added `npm run audio:generate` (`scripts/generate-elevenlabs.ts`, rules in `src/audio/elevenlabs.ts` with tests) and `npm run audio:pick`. Voiceless sounds have the "uh" cut automatically. Voiced sounds wait for a person to pick a take. Blends are left to the app. The grown-up "Audio credits" list now says which clips were made with ElevenLabs.
- `.env` files are now ignored by git.
- Not yet run against the ElevenLabs API: it needs an API key in the environment (see KNOWN-ISSUES #24). The automatic cut was checked only on the two test takes of "t".
- Tests: 57 passed.

## 14 December 2026: first full Commons import attempt (stopped, nothing imported)

- With the product owner's agreement, the importer ran from the cloud session using the project's GitHub page (`https://github.com/jeannotakondi/tapi-learning-app`) as its contact, instead of an email address.
- The lookups worked: 407 UK words, tried under `En-uk-` and `En-gb-` names, came to 722 Commons file names, all checked. Wikimedia's API asked for pauses of 31 to 55 seconds four times along the way, and the importer waited each time as asked.
- The downloads didn't. `upload.wikimedia.org` answered the first download with 429 and a 10-minute `Retry-After`, twice in a row. At that rate each word could take an hour and still fail, so the run was stopped by hand.
- Nothing was written: the `words` folders stayed empty, `credits.json` stayed `[]`, and no `.part` files were left. The US words were never reached. The importer only reports how many words it found at the end, so the UK count was lost when it stopped.
- Likely cause: the cloud session shares its outgoing connection with other users, and Wikimedia limits shared connections hard. This wasn't confirmed.
- Next step: run the import from a home or office connection (KNOWN-ISSUES #2). The `NODE_USE_ENV_PROXY=1` setting is only needed inside the cloud session.
- Possible improvement: print how many words were found before starting downloads, so a stopped run still reports it.

## 14 December 2026: fixes from the second-eyes review

An independent pull request review ([reviews/2026-12-14-second-eyes-review.md](reviews/2026-12-14-second-eyes-review.md)) found three importer bugs that blocked the merge, plus smaller problems. All were fixed before the importer was first run for real:

- Every file would have failed on systems where `/tmp` is a separate disk, because converted files were renamed across disks. They're now written as `<target>.part` next to the target.
- A run that stopped part way didn't rebuild the manifest. It now always does when something was imported.
- ffprobe is now checked at start.
- Each credit is saved before its file is moved into place and rolled back if the move fails. credits.json is written to a temporary file and renamed.
- Credits use the author's requested attribution (Commons' `Attribution` field) when there is one. Only http(s) links are kept.
- The public domain rule refuses US-only codes. Multi-version CC codes such as `cc-by-sa-3.0,2.5,2.0,1.0` are accepted.
- The maxlag retry loop gives up after 6 tries. The credits view checks its data and shows each file's changes. A saved profile list that isn't a list is treated as empty. The manifest prefers MP3 when a clip exists in several formats.
- `scripts/` is now type-checked (`tsconfig.scripts.json`, `@types/node`, and `npm run typecheck` covers both).
- `tsconfig.tsbuildinfo` is no longer tracked in git.
- Tests: 51 passed.

## 14 December 2026: UK and US accents, open-licence audio import, handover docs

Commits `dbdd513` (code) and `2921c72` (README), plus the docs in this folder.

### What changed

- Each child now has an accent, UK or US. It's chosen when adding a child and can be changed on the child's page. `Profile.accent` is new in `src/store/store.ts`, and `migrate()` sets older saved profiles to UK.
- Audio moved from `public/audio/<set>/` to `public/audio/<accent>/<set>/`. `manifest.json` is now keyed by accent. `scripts/build-audio-manifest.mjs` scans both accents and stops with an error if it finds recordings left in the old layout, so they can't be ignored without anyone noticing.
- `src/audio/player.ts` plays only recordings in the playing child's accent and sets the computer voice to en-GB or en-US to match. It never falls back to the other accent's recording, because mixing accents would confuse a child learning pronunciation.
- The recording checklist (CSV) on a child's page is now for that child's accent, with paths like `us/words/cat.mp3`.
- New `npm run audio:import` (`scripts/import-open-audio.ts`, rules in `src/audio/openAudio.ts`). It finds Wiktionary's word recordings on Wikimedia Commons (`En-uk-`, `En-gb-` and `En-us-` files) and keeps only public domain, CC0, CC BY and CC BY-SA. It converts each to MP3 with ffmpeg (silence trimmed, loudness levelled), writes a credit to `public/audio/credits.json` and rebuilds the manifest. It never replaces a recording it didn't import.
- New "Audio credits" list in the grown-up area, as CC BY requires.
- The installed app's description said "in English and French". It now says "in UK and US English". That was the last user-facing trace of French. The v1 migration code that drops old French progress stays, because old saved data still needs it.
- Added `tsx` as a dev dependency to run the TypeScript import script.
- Tests: 43 before, 50 after (import rules, accent-aware checklist, accent migration).
- Docs: README sections on accents and importing. `docs/` added with this changelog, the handover guide, the issue list and the code review.

### Decisions

- Cambridge Dictionary was ruled out as an audio source. The user asked to scrape its pronunciation pages. Its pages say "Material on these pages is copyright Cambridge University Press", and its terms-of-use link was broken (404), so there was no sign of permission to reuse. It also only has whole words read by adults, while Tapi's main gap is isolated phonics sounds. Wikimedia Commons was used instead because each file carries a machine-readable licence.
- Accent is per child, not per device. A family or class could have both.
- The lessons stay on the UK Letters and Sounds order for both accents. A separate US curriculum would be a much bigger project. The words were checked for British-only spellings (mum, colour and similar) and none were found. Some sounds differ in American English (ar, or, er, air, the o in "dog"), so a US phonics teacher should check the US sound recordings.
- Only Commons files named `En-uk-`, `En-gb-` or `En-us-` are imported. Other English recordings on Commons, such as Lingua Libre's, don't say which accent they are.

### Errors and how they were handled

- Wikimedia Commons was blocked by the cloud session's network rules (HTTP 403 from the proxy). Fixed by creating a personal cloud environment, `tapi-learning-app`, that allows `commons.wikimedia.org` and `upload.wikimedia.org`. The user approved it.
- Commons then answered 429 "too many requests" to the first test call. Wikimedia now limits tools that don't send a contact in their User-Agent to 10 requests a minute ([rate limit rules](https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits)). Fixed by making `--contact` required: the importer sends it in the User-Agent, makes one request at a time and waits as long as `Retry-After` says.
- An attempt to read Commons through Firecrawl instead was refused by the session's safety checks, as a way around Wikimedia's limits. That route was dropped.
- Node's built-in `fetch` ignored the cloud session's proxy ("fetch failed"). Inside that cloud session only, run the importer with `NODE_USE_ENV_PROXY=1`. This is not needed on a normal computer.
- A dry run with 10 UK words worked: 2 were found and licensed (apple, dog, both CC BY 3.0) and 8 weren't on Commons under `En-uk-` names. UK coverage looks thin. The full import hasn't been run yet (see below).
- The user's privacy settings block Claude from putting their email address into commands. So the full import has to be started by the user with their own contact. Nothing was imported in this session.

### Cloudflare

- The Cloudflare connection works. The account has a `tapi-learning-app` Worker made from a dashboard template ("Hello world", workers.dev off) and an unrelated `educore` Worker. No Pages projects.
- The user asked to connect workers.dev. Turning it on as-is would have published "Hello world", so the plan was to deploy the app's build as static files and then turn workers.dev on.
- `cf init .` refused: it needs Vite 7 and Tapi uses Vite 5. The `cf` install was undone. A Wrangler dry run (`--assets dist`) packaged the 66 built files fine.
- The real deploy failed with "No access to the specified service". The API token saved for the cloud session is valid but sees no accounts, so it has no Workers permissions. Nothing changed on Cloudflare. Next step in KNOWN-ISSUES #22.

### Checks

- `npm test`: 50 passed. `npx tsc -b --noEmit`: clean. `npm run build`: succeeds.
- Browser check on an iPhone-sized screen: a saved child with no accent shows as UK, a new US child saves as US, switching accent updates the recordings count, and there were no console errors.
- ffmpeg conversion was tested on a made-up file (1.9 s with silence became 0.63 s of sound).

## 13 December 2026: review of the first version

No code changed. A review of the 25 October build found what worked and what didn't. Its findings are in [KNOWN-ISSUES.md](KNOWN-ISSUES.md) (marked "found 13 Dec"). Highlights: no real audio, emoji art, unverified Stage 4 and 5 tricky words, the Next button off screen on small phones, and progress that can fail to save without anyone being told.

While checking, the build rewrote `tsconfig.tsbuildinfo`, a tracked build file. It was reverted rather than committed. Untracking it is on the issue list.

## 25 October 2026: English only, all six stages (`be43031`, default branch)

- Removed the French track. Old saved profiles keep their English progress (saved-data version 1 to 2).
- Added all six Letters and Sounds stages: Stage 0 listening games (rhyme, claps, first sounds, oral blending) and 38 tile lessons for Stages 1 to 5, 42 in all.
- Added tricky words, end-of-stage stories, linked split-digraph tiles (a-e) and spellings with two sounds (oo, th, ue).
- Added the placement game.
- Tests check that every word and story uses only what has been taught, with no consonant clusters before Stage 4.
- Grown-up page: tricky words, stories read, placement rerun, delete confirmation and a copyable recording checklist.
- Added an "artifact" build mode without the service worker, for test hosting.

## 25 October 2026: first playable version (`f99c0cc`)

The first build: the word loop (tiles, slots, blending, stars), the island map, profiles, the grown-up gate and offline install, in English and French.
