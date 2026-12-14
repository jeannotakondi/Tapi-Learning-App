// Imports openly licensed word recordings from Wikimedia Commons (the
// pronunciation files Wiktionary uses) into public/audio/<accent>/words/.
//
//   npm run audio:import -- --contact you@example.org
//   npm run audio:import -- --contact https://example.org --accent uk --limit 20 --dry-run
//
// --contact  Required. Wikimedia asks every automated tool to give an email or
//            web address in its User-Agent, and limits tools that don't.
//            You can set TAPI_AUDIO_CONTACT instead.
// --accent   uk, us or both (default both).
// --limit    Only look up this many words per accent. Handy for a first try.
// --dry-run  Look everything up and report, but download nothing.
// --refresh  Import again words that an earlier run imported.
//
// Rules: it only takes public domain, CC0, CC BY and CC BY-SA files. It never
// replaces a recording it didn't import itself, so your own recordings are safe.
// Every imported file gets a credit in public/audio/credits.json, which the app
// shows under "Audio credits" in the grown-up area.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACCENTS, type Accent, type AudioCredit, type RequiredClip, requiredClips } from '../src/audio/files';
import {
  acceptedLicence,
  COMMONS_API,
  type CommonsFile,
  commonsCandidates,
  creditFor,
  importableWords,
  parseCommonsQuery,
  sortCredits,
} from '../src/audio/openAudio';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const audioDir = join(root, 'public', 'audio');
const creditsFile = join(audioDir, 'credits.json');
const FORMATS = ['.mp3', '.m4a', '.ogg'];
const BATCH = 50; // Most titles the Commons API takes in one request.

// ---------- options ----------

function option(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}
const flag = (name: string) => process.argv.includes(`--${name}`);

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

const contact = option('contact') ?? process.env.TAPI_AUDIO_CONTACT;
if (!contact || !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || /^https?:\/\/\S+$/.test(contact))) {
  fail(
    'Give a contact email or web address: npm run audio:import -- --contact you@example.org\n' +
      'Wikimedia asks automated tools to say who runs them, and limits the ones that do not.',
  );
}
const accentOption = option('accent') ?? 'both';
if (!['uk', 'us', 'both'].includes(accentOption)) fail('--accent must be uk, us or both.');
const accents: Accent[] = accentOption === 'both' ? [...ACCENTS] : [accentOption as Accent];
const limit = option('limit') ? Number(option('limit')) : Infinity;
if (!(limit > 0)) fail('--limit must be a number above 0.');
const dryRun = flag('dry-run');
const refresh = flag('refresh');
const USER_AGENT = `TapiAudioImport/0.1 (${contact}) node/${process.versions.node}`;

for (const tool of ['ffmpeg', 'ffprobe']) {
  if (!dryRun && spawnSync(tool, ['-version']).status !== 0) {
    fail(`${tool} is needed to convert and check recordings. Install ffmpeg (https://ffmpeg.org/download.html), which includes both, and run this again.`);
  }
}

// ---------- polite fetching ----------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One request at a time, waiting as Wikimedia asks when it is busy. Stops after 6 tries. */
async function politeFetch(url: string, gapMs: number): Promise<Response> {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(gapMs);
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT } });
    if (res.status !== 429 && res.status !== 503) {
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
      return res;
    }
    const wait = Number(res.headers.get('retry-after')) || 5 * 2 ** attempt;
    console.log(`  Wikimedia is busy (${res.status}). Waiting ${wait}s as asked.`);
    await res.body?.cancel();
    await sleep(wait * 1000);
  }
  throw new Error(`Wikimedia kept answering "busy" for ${url}. Try again later.`);
}

async function lookUp(titles: string[]): Promise<Map<string, CommonsFile>> {
  const found = new Map<string, CommonsFile>();
  for (let i = 0; i < titles.length; i += BATCH) {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      redirects: '1',
      maxlag: '5',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      iiextmetadatafilter: 'License|LicenseShortName|LicenseUrl|Artist|Attribution',
      titles: titles.slice(i, i + BATCH).join('|'),
    });
    let answer: any;
    for (let tries = 0; ; tries++) {
      answer = await (await politeFetch(`${COMMONS_API}?${params}`, 1000)).json();
      if (answer?.error?.code !== 'maxlag') break;
      if (tries >= 6) throw new Error('Commons servers stayed overloaded (maxlag). Try again later.');
      console.log('  Commons servers are lagging. Waiting 5s.');
      await sleep(5000);
    }
    for (const [title, file] of parseCommonsQuery(answer)) found.set(title, file);
    console.log(`  looked up ${Math.min(i + BATCH, titles.length)} of ${titles.length} file names`);
  }
  return found;
}

// ---------- files ----------

function existingFile(accent: Accent, clip: RequiredClip): string | undefined {
  return FORMATS.map((ext) => join(audioDir, accent, clip.kind, `${clip.key}${ext}`)).find((f) => existsSync(f));
}

function loadCredits(): AudioCredit[] {
  if (!existsSync(creditsFile)) return [];
  const credits = JSON.parse(readFileSync(creditsFile, 'utf8'));
  if (!Array.isArray(credits)) fail(`${creditsFile} should hold a list. Fix or delete it, then run again.`);
  return credits;
}

/** Written to a temporary file and renamed, so an interrupted run can't leave half a file. */
function saveCredits(credits: AudioCredit[]) {
  const partial = `${creditsFile}.part`;
  writeFileSync(partial, JSON.stringify(sortCredits(credits), null, 2) + '\n');
  renameSync(partial, creditsFile);
}

function durationSeconds(file: string): number {
  const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Number((probe.stdout ?? '').trim()) || 0;
}

/** Mono MP3, quiet start and end trimmed, loudness levelled so every speaker sounds as loud as the next. */
function convert(input: string, output: string) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05';
  const filter = `${trim},areverse,${trim},areverse,loudnorm=I=-16:TP=-1.5:LRA=11`;
  // -f mp3 because the output name ends in .part, which ffmpeg can't guess a format from.
  const run = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-af', filter, '-ac', '1', '-ar', '44100', '-b:a', '96k', '-f', 'mp3', output], {
    encoding: 'utf8',
  });
  if (run.status !== 0) throw new Error(`ffmpeg could not convert it: ${run.stderr.trim().split('\n').pop()}`);
  if (durationSeconds(output) < 0.2) throw new Error('it was nearly silent after trimming');
}

// ---------- run ----------

interface Report {
  imported: string[];
  alreadyImported: number;
  ownRecordings: number;
  notOnCommons: string[];
  refused: string[];
  failed: string[];
}

async function main() {
  let credits = loadCredits();
  const credited = new Set(credits.map((c) => `${c.accent}/${c.kind}/${c.key}`));
  const words = importableWords(requiredClips());
  const tmp = mkdtempSync(join(tmpdir(), 'tapi-audio-'));
  const downloads = new Map<string, string>(); // Same file used for two keys ("cat" and the intro word for c): download once.
  const reports: Partial<Record<Accent, Report>> = {};
  let importedAny = false;

  try {
    for (const accent of accents) {
      const report: Report = { imported: [], alreadyImported: 0, ownRecordings: 0, notOnCommons: [], refused: [], failed: [] };
      reports[accent] = report;
      const wanted: RequiredClip[] = [];
      for (const clip of words) {
        const id = `${accent}/${clip.kind}/${clip.key}`;
        if (existingFile(accent, clip)) {
          if (!credited.has(id)) report.ownRecordings++; // A person's recording: never touched.
          else if (!refresh) report.alreadyImported++;
          else wanted.push(clip);
        } else wanted.push(clip);
      }
      const todo = wanted.slice(0, limit);
      console.log(`\n${accent.toUpperCase()}: looking for ${todo.length} words on Wikimedia Commons`);
      const found = await lookUp([...new Set(todo.flatMap((c) => commonsCandidates(c.script, accent)))]);

      for (const clip of todo) {
        const candidates = commonsCandidates(clip.script, accent)
          .map((t) => found.get(t))
          .filter((f): f is CommonsFile => Boolean(f));
        const file = candidates.find((f) => acceptedLicence(f.licenceCode));
        if (!file) {
          if (candidates.length) report.refused.push(`${clip.script} (${candidates.map((f) => f.licenceName || f.licenceCode || 'no licence given').join(', ')})`);
          else report.notOnCommons.push(clip.script);
          continue;
        }
        if (dryRun) {
          report.imported.push(`${clip.script} <- ${file.title}, ${file.licenceName}`);
          continue;
        }
        try {
          let original = downloads.get(file.url);
          if (!original) {
            original = join(tmp, `${downloads.size}${file.url.slice(file.url.lastIndexOf('.'))}`);
            writeFileSync(original, Buffer.from(await (await politeFetch(file.url, 500)).arrayBuffer()));
            downloads.set(file.url, original);
          }
          const target = join(audioDir, accent, clip.kind, `${clip.key}.mp3`);
          // Converted next to its target, not in the temp folder: renaming across disks (a tmpfs /tmp) fails.
          const partial = `${target}.part`;
          mkdirSync(dirname(target), { recursive: true });
          try {
            convert(original, partial);
          } catch (error) {
            if (existsSync(partial)) unlinkSync(partial);
            throw error;
          }
          // Credit first, then the file. If the run stops in between, the next run finds a credit with no
          // file and imports it again. The other order would leave a file that looks like your own recording
          // and never gets its credit.
          const id = `${accent}/${clip.kind}/${clip.key}`;
          const before = credits;
          credits = [...credits.filter((c) => `${c.accent}/${c.kind}/${c.key}` !== id), creditFor(clip, accent, file)];
          saveCredits(credits);
          try {
            renameSync(partial, target);
          } catch (error) {
            credits = before;
            saveCredits(credits);
            if (existsSync(partial)) unlinkSync(partial);
            throw error;
          }
          credited.add(id);
          importedAny = true;
          report.imported.push(clip.script);
          console.log(`  ${clip.script}: ${file.title} (${file.licenceName}, ${Math.round(statSync(target).size / 1024)} KB)`);
        } catch (error) {
          report.failed.push(`${clip.script}: ${(error as Error).message}`);
          console.error(`  ${clip.script}: FAILED, ${(error as Error).message}`);
        }
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
    // Also when the run stopped part way: files already imported must reach the manifest or the app won't play them.
    if (importedAny) {
      const manifest = spawnSync(process.execPath, [join(root, 'scripts', 'build-audio-manifest.mjs')], { stdio: 'inherit' });
      if (manifest.status !== 0) console.error('The audio manifest could not be rebuilt. Run npm run audio:manifest.');
    }
  }

  console.log(dryRun ? '\nDry run: nothing was downloaded.' : '\nDone.');
  for (const [accent, r] of Object.entries(reports) as [Accent, Report][]) {
    console.log(`\n${accent.toUpperCase()}`);
    console.log(`  ${dryRun ? 'Would import' : 'Imported'}: ${r.imported.length}`);
    if (dryRun) r.imported.forEach((line) => console.log(`    ${line}`));
    console.log(`  Already imported earlier: ${r.alreadyImported}`);
    console.log(`  Your own recordings, left alone: ${r.ownRecordings}`);
    console.log(`  Not on Commons in this accent (${r.notOnCommons.length}): ${r.notOnCommons.join(', ') || 'none'}`);
    console.log(`  Found but licence not allowed (${r.refused.length}): ${r.refused.join('; ') || 'none'}`);
    if (r.failed.length) console.log(`  FAILED (${r.failed.length}):\n    ${r.failed.join('\n    ')}`);
  }
  console.log('\nImported words still need a listen: Commons speakers vary, and some say a word differently from how Tapi teaches it.');
  if (Object.values(reports).some((r) => r && r.failed.length)) process.exit(1);
}

main().catch((error) => fail(`Import stopped: ${(error as Error).message}`));
