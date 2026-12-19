// Generates Tapi's audio with ElevenLabs text to speech, into public/audio/<accent>/<set>/.
//
//   npm run audio:generate -- --dry-run                 what it would make, and the credit cost
//   npm run audio:generate -- --accent uk --kinds sounds --keys t,p,s
//   npm run audio:generate                              everything that isn't recorded yet
//
// --accent   uk, us or both (default both).
// --kinds    any of sounds,words,tapi,stories (default all four). Blends are never
//            generated: the app builds them from the sounds, one tile at a time.
// --keys     only these clip keys, comma separated (e.g. t,p,cat).
// --limit    at most this many clips per accent.
// --takes    takes per sound (default 3). Words, lines and stories get one take.
// --refresh  generate again clips that an earlier run generated.
// --dry-run  list what would be made and the credit cost, without calling ElevenLabs.
//
// Needs ELEVENLABS_API_KEY (in the Claude cloud session, the network proxy fills in
// the real key, so any placeholder works there) and ffmpeg.
//
// Sounds are checked before they go into the app, because text to speech tends to
// add "uh" after a consonant:
// - vowels go in as generated;
// - voiceless sounds (s, t, p, sh...) have the "uh" cut off where the voice starts;
// - voiced sounds (b, d, m, z...) can't be checked by measuring, so they stay in
//   audio-review/ until a person listens and picks a take: npm run audio:pick.
// Every take is kept in audio-review/, with an index.html page to listen to them.
//
// It never replaces a recording it didn't generate itself, so recordings made by a
// person, and imported ones, are safe.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ACCENTS, type Accent, type ClipKind, type RequiredClip, requiredClips } from '../src/audio/files';
import { clipText, ELEVENLABS_API, GENERATED_KINDS, holdCutFrame, keepAndFade, MODEL_ID, soundCheck, VOICES, voicingCutFrame } from '../src/audio/elevenlabs';
import {
  audioDir,
  clipId,
  existingFile,
  type GeneratedClip,
  loadGenerated,
  rebuildManifest,
  reviewDir,
  saveGenerated,
  takePath,
  writeReviewPage,
} from './lib/generated';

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

const accentOption = option('accent') ?? 'both';
if (!['uk', 'us', 'both'].includes(accentOption)) fail('--accent must be uk, us or both.');
const accents: Accent[] = accentOption === 'both' ? [...ACCENTS] : [accentOption as Accent];
const kinds = (option('kinds') ?? GENERATED_KINDS.join(',')).split(',') as ClipKind[];
for (const k of kinds) if (!GENERATED_KINDS.includes(k)) fail(`--kinds: "${k}" isn't one of ${GENERATED_KINDS.join(', ')}.`);
const keys = option('keys')?.split(',');
const limit = option('limit') ? Number(option('limit')) : Infinity;
const takes = Number(option('takes') ?? 3);
if (!(limit > 0) || !(takes >= 1 && takes <= 5)) fail('--limit must be above 0 and --takes from 1 to 5.');
const dryRun = flag('dry-run');
const refresh = flag('refresh');
const apiKey = process.env.ELEVENLABS_API_KEY;

if (!dryRun) {
  if (!apiKey) fail('Set ELEVENLABS_API_KEY to your ElevenLabs API key (never commit it).');
  for (const tool of ['ffmpeg', 'ffprobe']) {
    if (spawnSync(tool, ['-version']).status !== 0) fail(`${tool} is needed. Install ffmpeg and run this again.`);
  }
}

// ---------- ElevenLabs ----------

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One request at a time. Waits when ElevenLabs says it's busy; stops on anything else. */
async function speak(text: string, accent: Accent): Promise<Buffer> {
  const url = `${ELEVENLABS_API}/v1/text-to-speech/${VOICES[accent].id}?output_format=mp3_44100_128`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey!, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: MODEL_ID, language_code: 'en' }),
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 429 || res.status >= 500) {
      const wait = Number(res.headers.get('retry-after')) || 10 * 2 ** attempt;
      console.log(`  ElevenLabs is busy (${res.status}). Waiting ${wait}s.`);
      await sleep(wait * 1000);
      continue;
    }
    if (res.status === 401) throw new Error(`ElevenLabs refused the API key, or the account is out of credits: ${detail}`);
    throw new Error(`ElevenLabs answered ${res.status}: ${detail}`);
  }
  throw new Error('ElevenLabs stayed busy. Try again later.');
}

// ---------- audio ----------

function run(args: string[]) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${(r.stderr ?? '').trim().split('\n').pop()}`);
}

/** Loudness per 10 ms: 'low' (below 400 Hz, the voice), 'high' (above 2.5 kHz, hiss) or 'full'. */
function bandLevels(file: string, band: 'low' | 'high' | 'full'): number[] {
  const filter = band === 'low' ? 'lowpass=f=400' : band === 'high' ? 'highpass=f=2500' : 'anull';
  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-i', file, '-af', `${filter},asetnsamples=441,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level`, '-f', 'null', '-'],
    { encoding: 'utf8' },
  );
  return (r.stderr ?? '')
    .split('\n')
    .filter((l) => l.includes('RMS_level='))
    .map((l) => {
      const v = l.split('=')[1].trim();
      return v === '-inf' ? -99 : Number(v);
    });
}

function peakDb(file: string): number {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  const m = /max_volume: (-?[\d.]+) dB/.exec(r.stderr ?? '');
  return m ? Number(m[1]) : 0;
}

function duration(file: string): number {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  return Number((r.stdout ?? '').trim()) || 0;
}

/**
 * Mono 44.1 kHz MP3 at a steady level, silence trimmed. A cut time ends the clip
 * there, fading out over fadeSeconds so the end sounds natural, not chopped.
 */
function finish(input: string, output: string, cutSeconds?: number, fadeSeconds = 0.04) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03';
  const filters = [
    ...(cutSeconds === undefined
      ? []
      : [`atrim=end=${cutSeconds.toFixed(3)}`, `afade=t=out:st=${Math.max(0, cutSeconds - fadeSeconds).toFixed(3)}:d=${fadeSeconds.toFixed(3)}`]),
    trim,
    'areverse',
    trim,
    'areverse',
  ];
  const trimmed = `${output}.trim.wav`;
  run(['-i', input, '-af', filters.join(','), '-ac', '1', '-ar', '44100', trimmed]);
  const gain = -1 - peakDb(trimmed); // Peak at -1 dB, so every clip is as loud as the next.
  run(['-i', trimmed, '-af', `volume=${gain.toFixed(2)}dB`, '-b:a', '128k', '-f', 'mp3', output]);
  rmSync(trimmed, { force: true });
  if (duration(output) < 0.05) throw new Error('it was nearly silent after trimming');
}

// ---------- run ----------

async function main() {
  const generated = loadGenerated();
  const clips = requiredClips().filter((c) => kinds.includes(c.kind) && (!keys || keys.includes(c.key)));
  let credits = 0;
  const plan: Array<{ accent: Accent; clip: RequiredClip; text: string; takes: number }> = [];

  for (const accent of accents) {
    let count = 0;
    for (const clip of clips) {
      if (count >= limit) break;
      const mine = generated[clipId(accent, clip.kind, clip.key)];
      const onDisk = existingFile(accent, clip.kind, clip.key);
      if (onDisk && !mine) continue; // A person's or an imported recording: never touched.
      if (mine && !refresh) continue;
      const text = clipText(clip, accent);
      const n = clip.kind === 'sounds' ? takes : 1;
      plan.push({ accent, clip, text, takes: n });
      credits += [...text].length * n;
      count++;
    }
  }

  console.log(`${plan.length} clips to make (${plan.filter((p) => p.clip.kind === 'sounds').length} of them sounds), about ${credits} ElevenLabs credits.`);
  if (dryRun) {
    for (const p of plan.slice(0, 40)) console.log(`  ${p.accent} ${p.clip.kind}/${p.clip.key}: ${p.text}${p.takes > 1 ? ` (${p.takes} takes)` : ''}`);
    if (plan.length > 40) console.log(`  ...and ${plan.length - 40} more`);
    console.log('\nDry run: nothing was generated.');
    return;
  }

  const report = { ready: [] as string[], trimmed: [] as string[], listen: [] as string[], failed: [] as string[] };
  let made = 0;
  try {
    for (const { accent, clip, text, takes: n } of plan) {
      const id = clipId(accent, clip.kind, clip.key);
      try {
        const check = clip.kind === 'sounds' ? soundCheck(clip.key) : 'word';
        const results: Array<{ take: number; cut?: number }> = [];
        for (let take = 1; take <= n; take++) {
          const raw = `${takePath(accent, clip.kind, clip.key, take)}.raw.mp3`;
          mkdirSync(join(reviewDir, accent, clip.kind), { recursive: true });
          writeFileSync(raw, await speak(text, accent));
          let cut: number | undefined;
          let fade = 0.04;
          if (check === 'hiss' || check === 'stop' || check === 'hum') {
            // Measure at a fixed level, so a quiet take is judged like a loud one.
            const level = `${raw}.level.wav`;
            run(['-i', raw, '-af', `volume=${(-1 - peakDb(raw)).toFixed(2)}dB`, '-ac', '1', '-ar', '44100', level]);
            const hold = keepAndFade(clip.key);
            const frame =
              check === 'hiss'
                ? voicingCutFrame(bandLevels(level, 'low'), -26, bandLevels(level, 'high'))
                : holdCutFrame(bandLevels(level, 'full'), hold!.keepMs);
            if (frame !== undefined) cut = frame / 100;
            if (hold) fade = hold.fadeMs / 1000;
            rmSync(level, { force: true });
          }
          finish(raw, takePath(accent, clip.kind, clip.key, take), cut, fade);
          rmSync(raw, { force: true });
          results.push({ take, cut });
        }
        // Prefer a hiss take that needed no cutting. Stops and hums go in straight away, so the
        // voice never switches to the computer voice mid-word, but a person should check them.
        const best = results.find((r) => r.cut === undefined) ?? results[0];
        const status: GeneratedClip['status'] =
          check === 'stop' || check === 'hum' ? 'check-by-ear' : best.cut !== undefined ? 'trimmed' : 'ready';
        const target = join(audioDir, accent, clip.kind, `${clip.key}.mp3`);
        mkdirSync(join(audioDir, accent, clip.kind), { recursive: true });
        copyFileSync(takePath(accent, clip.kind, clip.key, best.take), `${target}.part`);
        renameSync(`${target}.part`, target);
        generated[id] = {
          accent,
          kind: clip.kind,
          key: clip.key,
          text,
          voice: VOICES[accent].name,
          model: MODEL_ID,
          takes: n,
          take: best.take,
          status,
          generatedAt: new Date().toISOString(),
        };
        saveGenerated(generated);
        made++;
        (status === 'check-by-ear' ? report.listen : status === 'trimmed' ? report.trimmed : report.ready).push(id);
        console.log(`  ${id}: ${status}${n > 1 ? ` (take ${best.take} of ${n})` : ''}`);
      } catch (error) {
        report.failed.push(`${id}: ${(error as Error).message}`);
        console.error(`  ${id}: FAILED, ${(error as Error).message}`);
        if (/refused the API key|out of credits/.test((error as Error).message)) throw error;
      }
    }
  } finally {
    if (made) {
      rebuildManifest();
      writeReviewPage(loadGenerated());
    }
  }

  console.log(`\nIn the app now: ${report.ready.length} as generated, ${report.trimmed.length} with the "uh" cut off, ${report.listen.length} kept short.`);
  console.log(`Kept short, to check by ear (stops and hums): ${report.listen.length}${report.listen.length ? `\n  ${report.listen.join(', ')}` : ''}`);
  console.log(`Listen to every take: open ${join('audio-review', 'index.html')}. Pick one with: npm run audio:pick -- <accent> <sound> <take>`);
  if (report.failed.length) {
    console.log(`FAILED (${report.failed.length}):\n  ${report.failed.join('\n  ')}`);
    process.exit(1);
  }
}

if (!existsSync(audioDir)) fail(`Can't find ${audioDir}.`);
main().catch((error) => fail(`Generation stopped: ${(error as Error).message}`));
