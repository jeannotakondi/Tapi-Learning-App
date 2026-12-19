import { describe, expect, it } from 'vitest';
import { requiredClips } from './files';
import { clipText, GENERATED_KINDS, missingIpa, soundCheck, voicingCutFrame } from './elevenlabs';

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
    expect(soundCheck('t')).toBe('voiceless');
    expect(soundCheck('sh')).toBe('voiceless');
    expect(soundCheck('m')).toBe('voiced');
    expect(soundCheck('b')).toBe('voiced');
    expect(soundCheck('a')).toBe('vowel');
    expect(soundCheck('igh')).toBe('vowel');
  });

  it('cuts a voiceless sound where the "uh" starts', () => {
    // Measured on two real takes of /t/: the second turns voiced at frame 21.
    const clean = [-85, -85, -59, -46, -47, -49, -51, -50, -45, -48, -53, -59, -64, -71, -77, -85];
    const withUh = [-86, -85, -72, -58, -49, -41, -46, -48, -44, -48, -40, -27, -22, -22, -26, -35, -54, -70];
    expect(voicingCutFrame(clean)).toBeUndefined();
    expect(voicingCutFrame(withUh)).toBe(11);
    expect(voicingCutFrame([-90, -90])).toBeUndefined();
  });
});
