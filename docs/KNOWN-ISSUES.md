# Known issues and next steps

Last updated 14 December 2026. Fixed items move to [CHANGELOG.md](CHANGELOG.md).

Severity:

- Blocker means children shouldn't use the app until it's fixed.
- High means fix before a public release.
- Medium means fix soon.
- Low means fix when convenient.

"Found" says where each issue came from: the 13 December review of the first version, the 14 December pull request review in [reviews/](reviews/), or work done on 14 December.

## Content and audio

| # | Issue | Severity | Found | Notes and next step |
| --- | --- | --- | --- | --- |
| 1 | Almost no real audio. Each accent needs 802 clips. The computer-voice stand-in adds "uh" to sounds like t and p, which breaks blending. | Blocker | 13 Dec | The importer covers some single words only. Sounds, blends, Tapi's lines and stories need a person. Use the per-accent checklist on any child's page. Sounds matter most. |
| 2 | The full Commons import hasn't completed. A run from the cloud session on 14 Dec looked up every UK word, but Wikimedia's file server refused the first download twice with a 10-minute wait each time, so it was stopped with nothing imported. The shared cloud connection is the likely cause (not confirmed). | High | 14 Dec | Run `npm run audio:import -- --contact https://github.com/jeannotakondi/tapi-learning-app` from a home or office connection, commit `public/audio/`, then have someone listen to every imported word before children hear it. |
| 3 | UK coverage on Commons looks thin. In a 10-word sample, only 2 had `En-uk-` recordings. | Medium | 14 Dec | Expect most UK words to stay unrecorded after the import. Commons may name other UK recordings differently; nobody has checked yet. |
| 4 | The US accent uses the UK lesson order. Some sounds differ in American English (ar, or, er, air, the o in "dog"). | High (for US children) | 14 Dec | A US phonics teacher should review the US sound recordings, and decide whether any lessons need a US variant. |
| 5 | Art is placeholder. Word pictures and avatars are emoji and look different on each device. Words with no picture (such as "at") show an ear. | High | 13 Dec | Commission illustrations. |
| 6 | The Stage 4 and 5 tricky-word lists came from memory in the lesson plan. | High | 13 Dec | Check them against the original Letters and Sounds document. |
| 7 | Guessed teaching rules: star cut-offs, the "3 misses then review" threshold, how a placement miss is counted, and two lessons that bring in more than 2 sounds. | Medium | 13 Dec | Tune after testing with 5 to 10 children aged 4 to 7. |
| 8 | Stage 0 has no everyday sound effects (doorbell, dog barking) that Letters and Sounds Phase 1 uses. | Medium | 13 Dec | Needs openly licensed or commissioned sound effects. |
| 9 | Should the credits page say the converted MP3s are shared under CC BY-SA, as BY-SA asks for adaptations? | Medium | 14 Dec review | Product owner decision, ideally with legal advice, before any public release. |

## App bugs

| # | Issue | Severity | Found | Notes and next step |
| --- | --- | --- | --- | --- |
| 10 | On small phones (iPhone 13 size), the "You did it!" screen pushes the Next button below the screen edge, so a child has to scroll. Tapi is also cut off on the word screen. | High | 13 Dec | Fit the lesson screens to the viewport height (`100dvh`) and shrink the reward art on short screens. |
| 11 | If saving progress fails (private browsing, storage full), the app carries on and nobody is told. | High | 13 Dec | `save()` in `src/store/store.ts` swallows the error. Show a grown-up warning instead. |
| 12 | Corrupt saved data is replaced with an empty state on the next save, so all progress is lost. | Medium | 13 Dec, 14 Dec review | `load()` falls back to the initial state on any error. Keep a copy of the bad data before overwriting, or ask a grown-up. |
| 13 | There's no backup or export of progress. Clearing the browser or changing device loses everything. | Medium | 13 Dec | Add export and import of the saved data in the grown-up area. |
| 14 | "A teacher can add a whole class" is promised on the grown-ups screen, but children can only be added one at a time. | Medium | 13 Dec | Remove the line or build class setup. |
| 15 | If a device has no American computer voice, a US child hears any English voice, which may be British. | Low | 14 Dec | Only affects the stand-in voice, which children shouldn't hear anyway. |
| 16 | The grown-up area can be opened by typing `#/grown-ups` in the address bar, without holding the button. | Low | 14 Dec | Not reachable from an installed app without a URL bar. Decide whether it matters for the web version. |

## Engineering and process

| # | Issue | Severity | Found | Notes and next step |
| --- | --- | --- | --- | --- |
| 17 | No `main` branch. The default branch is `claude/great-carson-oebmy8`. No pull request has ever been opened. | High | 14 Dec | Create `main` from the reviewed branch, make it the default and protect it. |
| 18 | No CI. Tests only run when someone runs them. | High | 13 Dec, 14 Dec review | Add a GitHub Actions workflow for `npm ci`, `npm test`, `npm run typecheck` and `npm run build` on pull requests. |
| 19 | No lint script. Prettier is installed but nothing runs it. | Low | 13 Dec, 14 Dec review | Add ESLint and a `format` script, and run both in CI. |
| 20 | Only engine and content code have tests. No screen is tested, although Testing Library is installed. | Medium | 13 Dec | Start with the word loop and the grown-up gate. |
| 21 | Not packaged for the App Store or Google Play. | Low | 13 Dec | Capacitor is one option. Decide after the web version is in use. |
| 22 | Nothing is deployed. The Cloudflare Worker `tapi-learning-app` is still the "Hello world" dashboard template, with workers.dev off. A deploy on 14 Dec failed because the API token saved for the cloud session has no account permissions. | Medium | 14 Dec | Create an API token from the "Edit Cloudflare Workers" template for Jeannot's account, replace the saved one, then run the deploy command in HANDOVER.md. |
| 27 | Levels 17 to 24 show as "Coming soon": their lessons, stories and audio aren't written yet. | High | 19 Dec | Next: Stage 7 (beginnings like un-, re-, dis-; -ness and -ment; longer words in beats), with separate UK and US spellings from here on. |
| 28 | American audio for Stage 6 (levels 14 to 16) isn't made yet: 98 clips, about 865 ElevenLabs credits. | High | 19 Dec | Upgrade the ElevenLabs plan, then `npm run audio:generate -- --accent us`. |
| 29 | Stage 6 word lists and the ending sounds (ing, es, ed, est, ful, less, ly, ness) haven't been checked by a teacher. | Medium | 19 Dec | Have a teacher review `src/curriculum/english/stage6.ts` and listen to the ending tiles. |
| 24 | The ElevenLabs audio was made on the free plan, which isn't licensed for commercial use. | Blocker (for release) | 19 Dec | Upgrade (Starter or above), then run `npm run audio:generate -- --refresh` and pick the voiced sounds again. Fine for a private test before that. |
| 25 | 15 voiced sounds per accent (b, d, g, j, l, m, n, ng, r, v, w, y, z, the th in "feather", qu) aren't in the app yet. Until they are, those tiles use the computer voice. | High | 19 Dec | Listen to the 3 takes of each and run `npm run audio:pick -- <uk|us> <sound> <take>`. |
| 26 | Nobody has listened to the full generated set yet. | High | 19 Dec | Listen to the sounds first, then a sample of words, lines and stories in each accent. |
| 23 | `cf`, Cloudflare's recommended CLI, can't set up this project because it needs Vite 7 or newer, and Tapi is on Vite 5. | Low | 14 Dec | Upgrade Vite (with Vitest and vite-plugin-pwa) in its own pull request, then switch deploys to `cf`. Until then, deploy with the one-off Wrangler command. |

## Suggested order

1. Branches and CI (17, 18), so every later change is reviewed and tested.
2. Run the Commons import and listen to the results (2), then plan recording sessions for sounds and blends in both accents (1, 4).
3. Small-phone layout and save failures (10, 11, 12).
4. Verify the tricky words (6) and commission art (5).
5. Test with children and tune the guessed rules (7).
