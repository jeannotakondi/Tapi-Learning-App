import { describe, expect, it } from 'vitest';
import { requiredClips } from './files';
import { clipText, GENERATED_KINDS, holdCutFrame, keepAndFade, missingIpa, soundCheck, voicingCutFrame } from './elevenlabs';

describe('ElevenLabs generation rules', () => {
  it('has IPA for every sound in both accents', () => {
    expect(missingIpa()).toEqual([]);
  });

  it('sends IPA for sounds, following the accent', () => {
    const o = { kind: 'sounds' as const, key: 'o', script: '' };
    expect(clipText(o, 'uk')).toBe('/ɒ/');
    expect(clipText(o, 'us')).toBe('/ɑ/');
    expect(clipText({ kind: 'sounds', key: 't', script: '' }, 'us')).toBe('/t/');
  });

  it('sends words and lines as they are written', () => {
    expect(clipText({ kind: 'words', key: 'cat', script: 'cat' }, 'uk')).toBe('cat');
  });

  it('never generates blends', () => {
    expect(GENERATED_KINDS).not.toContain('blends');
    const blend = requiredClips().find((c) => c.kind === 'blends')!;
    expect(() => clipText(blend, 'uk')).toThrow(/built by the app/);
  });

  it('sorts sounds into the right checks', () => {
    expect(soundCheck('t')).toBe('stop');
    expect(soundCheck('b')).toBe('stop');
    expect(soundCheck('sh')).toBe('hiss');
    expect(soundCheck('m')).toBe('hum');
    expect(soundCheck('n')).toBe('hum');
    expect(soundCheck('a')).toBe('vowel');
    expect(soundCheck('igh')).toBe('vowel');
  });

  it('cuts a voiceless sound where the "uh" starts', () => {
    // Measured on two real takes of /t/: the second turns voiced at frame 21.
    const clean = [-85, -85, -59, -46, -47, -49, -51, -50, -45, -48, -53, -59, -64, -71, -77, -85];
    const withUh = [-86, -85, -72, -58, -49, -41, -46, -48, -44, -48, -40, -27, -22, -22, -26, -35, -54, -70];
    expect(voicingCutFrame(clean)).toBeUndefined();
    expect(voicingCutFrame(withUh)).toBe(12);
    expect(voicingCutFrame([-90, -90])).toBeUndefined();
  });

  it('treats low frequencies as loud as the hiss as an "uh", even in a quiet take', () => {
    const low = [-80, -50, -48, -45, -38, -37];
    const high = [-80, -20, -21, -30, -40, -42];
    expect(voicingCutFrame(low)).toBeUndefined();
    expect(voicingCutFrame(low, -26, high)).toBe(4);
  });

  it('does not mistake the pop of p or x for an "uh"', () => {
    // Measured on real generated takes, levelled to a -1 dB peak, from the first sound frame.
    const pLow = [-36, -31, -34, -32, -29, -34, -35, -30, -20, -17, -15, -12, -10, -10];
    const pHigh = [-29, -27, -24, -24, -25, -26, -26, -23, -24, -26, -26, -29, -29, -30];
    expect(voicingCutFrame(pLow, -26, pHigh)).toBe(8); // the "uh" after the p
    const xLow = [-34, -34, -32, -41, -40, -42, -43, -43, -46, -45, -46, -48, -50, -48];
    const xHigh = [-20, -23, -23, -19, -14, -13, -13, -14, -14, -14, -14, -14, -15, -15];
    expect(voicingCutFrame(xLow, -26, xHigh)).toBeUndefined(); // no "uh" at all
  });

  it('keeps a stop to a short puff', () => {
    // Measured: a generated /t/ with 0.3 s of breath, hiss starting at frame 2.
    const longPuff = [-81, -71, -38, -24, -20, -14, -13, -12, -13, -12, -12, -12, -13, -14, -17, -17, -19, -21, -23, -25, -27, -29, -30, -32];
    expect(holdCutFrame(longPuff, keepAndFade('t')!.keepMs)).toBe(15);
    expect(holdCutFrame([-80, -30, -20, -40, -60], 130)).toBeUndefined();
  });

  it('asks for held hums and keeps only their steady start', () => {
    expect(clipText({ kind: 'sounds', key: 'n', script: '' }, 'uk')).toBe('/nː/');
    expect(clipText({ kind: 'sounds', key: 'p', script: '' }, 'uk')).toBe('/p/');
    expect(keepAndFade('m')).toEqual({ keepMs: 380, fadeMs: 90 });
    expect(keepAndFade('kw')!.keepMs).toBeGreaterThan(keepAndFade('p')!.keepMs);
    expect(keepAndFade('s')).toBeUndefined();
  });
});
