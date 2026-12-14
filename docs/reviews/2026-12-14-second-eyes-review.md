# Second-eyes review: accents and open-licence audio import

- Date: 14 December 2026
- Branch: `claude/optimistic-cerf-rhi6hi`, base `be43031` (the default branch)
- Commits reviewed: `dbdd513` (code) and `2921c72` (README)
- Reviewer: an independent Claude code-review agent working as a pull request reviewer. It read the full diff and ran the tests and typecheck, and it didn't see how the author reasoned. A human developer should still review this before merging.
- Verdict: request changes. Three importer bugs blocked the merge. All were fixed the same day (see "What happened to each finding").

## Summary of the reviewer's findings

The app side was judged solid: the saved-data migration, picking audio by accent, the accent picker's accessibility and the credits view. The importer had three blocking bugs, plus gaps where a failure could leave files, credits and the manifest out of step.

### Blocking

1. Every file failed when `/tmp` is a separate filesystem. The importer converted into the temp folder and then renamed the file into `public/audio/`. A rename can't cross disks, so on systems where `/tmp` is tmpfs (Fedora, Arch, newer Debian) every file would fail and nothing would be imported.
2. The manifest wasn't rebuilt when a run stopped part way. Files already imported would be on disk and credited, but the app wouldn't play them until someone ran `npm run audio:manifest`.
3. ffprobe was used but never checked. If it was missing, every file failed with "Cannot read properties of null".

### Should fix

4. Files and credits could drift apart. The file was moved into place before its credit was saved. A crash in between left a file the next run would treat as "your own recording" and never credit. credits.json was also written in place, so an interrupted write could corrupt it.
5. The author's requested attribution was dropped. Commons stores "credit me like this" in an `Attribution` field, and CC BY asks for credit in the manner the author requests.
6. Credit links weren't checked before going into `href`. A `javascript:` link would render. That's low risk, since the data comes from Commons through a script you run.
7. The importer wasn't type-checked. `tsc` only covered `src/`.
8. The public domain rule was too broad. It accepted any `pd-*` code, including US-only ones such as `pd-us-*` and `pd-ineligible-usonly`.

### Nits

9. The "Commons is lagging" retry loop had no limit.
10. The credits view didn't check that the file was a list, or that the screen was still open when the data arrived.
11. A saved profile list that isn't a list would make the app start empty and then overwrite the stored data.
12. If both `cat.m4a` and `cat.mp3` existed, the manifest picked `.m4a`.

### Questions the reviewer asked

- Should multi-version licence codes such as `cc-by-sa-3.0,2.5,2.0,1.0` be accepted? They were being refused.
- Should the credits show each record's stored "changes" text instead of one fixed sentence?
- Should the credits page say the converted MP3s are offered under the same licence (CC BY-SA asks for that on adaptations)?

### Process gaps the reviewer raised

No CI and no lint script. `tsconfig.tsbuildinfo` tracked in git. The default branch is a `claude/*` branch, not `main`.

## What happened to each finding

| # | Finding | Outcome |
| --- | --- | --- |
| 1 | Rename across disks | Fixed. The importer converts to `<target>.part` next to the target and renames within the same folder. |
| 2 | Manifest not rebuilt after a stop | Fixed. The rebuild runs in `finally` whenever at least one file was imported. |
| 3 | ffprobe not checked | Fixed. Both tools are checked at start (skipped for `--dry-run`), and a missing output no longer throws. |
| 4 | Files and credits drift | Fixed. The credit is saved first, then the file is moved. If the move fails the credit is rolled back. credits.json is written to a `.part` file and renamed. |
| 5 | Attribution dropped | Fixed. The importer fetches `Attribution` and uses it ahead of the plain author name. |
| 6 | Unchecked links | Fixed. Only `http(s)` links are kept, and the credits view shows the file name when there's no link. |
| 7 | Importer not type-checked | Fixed. Added `tsconfig.scripts.json` and `@types/node`. `npm run typecheck` now covers `scripts/`. |
| 8 | Public domain too broad | Fixed. Only `cc0`, `pd`, `pd-self`, `pd-author`, `pd-user` and `pd-old*` are accepted. US-only codes are refused and tested. |
| 9 | Unlimited maxlag retries | Fixed. It gives up after 6 tries with a clear message. |
| 10 | Credits view checks | Fixed. It checks for a list and ignores late answers after the screen closes. |
| 11 | Broken saved profile list | Fixed. A non-list is treated as no profiles. The overwrite risk remains for any other corruption: see KNOWN-ISSUES. |
| 12 | m4a beats mp3 | Fixed. MP3 is preferred, then m4a, then ogg. |
| Q1 | Multi-version licence codes | Accepted now, since every version listed is CC BY or BY-SA. Tested. Not yet confirmed against real Commons data. |
| Q2 | Show stored changes | Done. Each credit line ends with its own "changes" text. |
| Q3 | Say the MP3s are BY-SA too | Open. It needs a decision from the product owner, ideally with legal advice. Tracked in KNOWN-ISSUES. |
| Process | tsbuildinfo tracked | Fixed. Untracked and added to `.gitignore`. |
| Process | No CI or lint, default branch | Open. Tracked in KNOWN-ISSUES and the handover guide. |

Checks after the fixes: `npm test` 51 passed, `npm run typecheck` clean (app and scripts), and ffmpeg writes valid MP3 to a `.part` name. The fixed importer hasn't been run against Commons yet, because that needs the product owner's contact address.
