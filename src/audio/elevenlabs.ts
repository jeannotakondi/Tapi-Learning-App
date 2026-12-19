// Rules for generating Tapi's audio with ElevenLabs text to speech.
// Pure functions only: scripts/generate-elevenlabs.ts does the network and file work.
import { track } from '../curriculum';
import type { Accent, ClipKind, RequiredClip } from './files';

export const ELEVENLABS_API = 'https://api.elevenlabs.io';
export const MODEL_ID = 'eleven_v4';

/** ElevenLabs' own premade voices, chosen in the December 2026 listening test. */
export const VOICES: Record<Accent, { id: string; name: string }> = {
  uk: { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice (British)' },
  us: { id: 'hpp4J3VqNfWAUOO0d1Us', name: 'Bella (American)' },
};

/**
 * Each sound in IPA. Eleven v4 reads IPA written between slashes. UK and US
 * differ where the accents do: the o in "dog", r after vowels, oa, and so on.
 */
const UK: Record<string, string> = {
  s: 's', a: 'æ', t: 't', p: 'p', i: 'ɪ', n: 'n', m: 'm', d: 'd', g: 'ɡ', o: 'ɒ',
  k: 'k', e: 'e', u: 'ʌ', r: 'ɹ', h: 'h', b: 'b', f: 'f', l: 'l',
  j: 'dʒ', v: 'v', w: 'w', x: 'ks', y: 'j', z: 'z', kw: 'kw',
  ch: 'tʃ', sh: 'ʃ', th: 'θ', th_voiced: 'ð', ng: 'ŋ',
  ai: 'eɪ', ee: 'iː', igh: 'aɪ', oa: 'əʊ', oo: 'uː', oo_short: 'ʊ', ar: 'ɑː', or: 'ɔː',
  ur: 'ɜː', ow: 'aʊ', oi: 'ɔɪ', ear: 'ɪə', air: 'eə', ure: 'ʊə', er: 'ə', yoo: 'juː',
  ing: 'ɪŋ', es: 'ɪz', ed_id: 'ɪd', est: 'ɪst', ful: 'fʊl', less: 'ləs', ly: 'li', ness: 'nəs',
}; // prettier-ignore

const US: Record<string, string> = {
  ...UK,
  e: 'ɛ', o: 'ɑ', ee: 'i', oa: 'oʊ', oo: 'u', ar: 'ɑɹ', or: 'ɔɹ',
  ur: 'ɝ', ear: 'ɪɹ', air: 'ɛɹ', ure: 'ʊɹ', er: 'ɚ', yoo: 'ju', ful: 'fəl',
}; // prettier-ignore

export const SOUND_IPA: Record<Accent, Record<string, string>> = { uk: UK, us: US };

/**
 * How a generated sound is checked. Text to speech tends to add "uh" after a
 * consonant. For voiceless sounds that "uh" is the only voiced part, so it can
 * be found and cut. A voiced sound can't be told apart from its "uh" by
 * measuring, so a person has to listen and pick a take.
 */
export type SoundCheck = 'vowel' | 'hiss' | 'stop' | 'hum';

/** Voiceless sounds you can hold (sss, fff, shhh): the "uh" is found by measuring and cut. */
const HISS = new Set(['s', 'h', 'f', 'sh', 'ch', 'th', 'x']);
/** Popped sounds: only the pop is kept, about 0.12 s, then a soft fade. */
const STOP = new Set(['t', 'p', 'k', 'b', 'd', 'g', 'j', 'kw']);
/** Voiced sounds you can hold (mmm, nnn, zzz): asked for held, and only the steady start is kept. */
const HUM = new Set(['m', 'n', 'ng', 'l', 'r', 'v', 'z', 'w', 'y', 'th_voiced']);

export function soundCheck(soundId: string): SoundCheck {
  if (HISS.has(soundId)) return 'hiss';
  if (STOP.has(soundId)) return 'stop';
  if (HUM.has(soundId)) return 'hum';
  return 'vowel';
}

/**
 * How much of a stop or hum to keep after the sound starts, and how long the
 * fade at the end is. A long, gentle fade keeps the cut from sounding chopped.
 * qu is k + w, so it needs longer than a single pop.
 */
export function keepAndFade(soundId: string): { keepMs: number; fadeMs: number } | undefined {
  const check = soundCheck(soundId);
  if (check === 'stop') return { keepMs: soundId === 'kw' ? 240 : 130, fadeMs: 50 };
  if (check === 'hum') return { keepMs: 380, fadeMs: 90 };
  return undefined;
}

/** Where to end a stop or hum: keepMs after the sound starts (full-band level above -40 dB, 10 ms frames). */
export function holdCutFrame(levels: number[], keepMs: number): number | undefined {
  const start = levels.findIndex((l) => l > -40);
  const end = start + Math.round(keepMs / 10);
  if (start === -1 || levels.length <= end) return undefined;
  return end;
}

/** Blends aren't generated: the app builds them from the sound recordings, one tile at a time. */
export const GENERATED_KINDS: ClipKind[] = ['sounds', 'words', 'tapi', 'stories'];

/** The text sent to ElevenLabs for one clip. */
export function clipText(clip: RequiredClip, accent: Accent): string {
  if (clip.kind === 'sounds') {
    const ipa = SOUND_IPA[accent][clip.key];
    if (!ipa) throw new Error(`No IPA for sound "${clip.key}" in ${accent}. Add it to SOUND_IPA.`);
    // A held hum (/mː/) gives a long steady part to keep, before any "uh" comes in.
    return soundCheck(clip.key) === 'hum' ? `/${ipa}ː/` : `/${ipa}/`;
  }
  if (clip.kind === 'blends') throw new Error('Blends are built by the app, not generated.');
  return clip.script;
}

/**
 * Where to cut a voiceless sound so the "uh" after it goes. levels are the
 * loudness below 400 Hz (the voice's range), in dB, one per 10 ms. A voiceless
 * sound stays quiet there; the "uh" makes it jump. Returns the frame to cut
 * at, or undefined when the take never turns voiced (nothing to cut).
 */
export function voicingCutFrame(levels: number[], threshold = -26, high?: number[]): number | undefined {
  const start = levels.findIndex((l) => l > -70);
  if (start === -1) return undefined;
  // Voiced: clearly loud low down, or (when the high band is given) louder low down than
  // the hiss above 2.5 kHz, which a voiceless sound never is. The pop that opens p, k or x
  // has some low energy too, so the first 30 ms are skipped, and the voice must last 20 ms.
  const voiced = (i: number) => {
    const l = levels[i];
    return l !== undefined && (l > threshold || (high !== undefined && l > -40 && l >= (high[i] ?? -99)));
  };
  const cut = levels.findIndex((_, i) => i > start + 2 && voiced(i) && voiced(i + 1));
  return cut === -1 ? undefined : cut;
}


/** Every sound id the lessons use must have IPA in both accents. */
export function missingIpa(): string[] {
  return Object.keys(track.sounds).flatMap((id) => (['uk', 'us'] as const).filter((a) => !SOUND_IPA[a][id]).map((a) => `${a}:${id}`));
}
