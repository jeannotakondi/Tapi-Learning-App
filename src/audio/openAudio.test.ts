import { describe, expect, it } from 'vitest';
import { requiredClips } from './files';
import { acceptedLicence, commonsCandidates, creditFor, importableWords, parseCommonsQuery, plainText } from './openAudio';

describe('open audio import', () => {
  it('looks for Wiktionary files named by accent', () => {
    expect(commonsCandidates('cat', 'uk')).toEqual(['File:En-uk-cat.ogg', 'File:En-gb-cat.ogg']);
    expect(commonsCandidates('cat', 'us')).toEqual(['File:En-us-cat.ogg']);
    expect(commonsCandidates('Mr', 'us')).toEqual(['File:En-us-Mr.ogg', 'File:En-us-mr.ogg']);
  });

  it('only imports single words, never sounds, blends or story pages', () => {
    const words = importableWords(requiredClips());
    expect(words.length).toBeGreaterThan(200);
    expect(words.every((c) => c.kind === 'words')).toBe(true);
    expect(words.map((c) => c.script)).toContain('cat');
  });

  it('accepts only licences Tapi may ship', () => {
    for (const ok of ['cc0', 'pd', 'pd-self', 'cc-by-2.5', 'cc-by-4.0', 'cc-by-sa-3.0', 'CC-BY-SA-4.0', 'cc-by-sa-2.5-nl']) {
      expect(acceptedLicence(ok), ok).toBe(true);
    }
    for (const no of [undefined, '', 'cc-by-nc-2.0', 'cc-by-nc-sa-4.0', 'cc-by-nd-3.0', 'gfdl', 'fair use', 'arr']) {
      expect(acceptedLicence(no), String(no)).toBe(false);
    }
  });

  it('keeps the author as plain text', () => {
    expect(plainText('<a href="//commons.wikimedia.org/wiki/User:Jo">Jo &amp; Sam</a>')).toBe('Jo & Sam');
  });

  it('maps Commons answers back to the title asked for, and skips missing files', () => {
    const files = parseCommonsQuery({
      query: {
        normalized: [{ from: 'File:En-uk-cat.ogg', to: 'File:En-uk-cat.ogg' }],
        redirects: [{ from: 'File:En-gb-cat.ogg', to: 'File:En-uk-cat (2).ogg' }],
        pages: [
          { title: 'File:En-us-cat.ogg', missing: true },
          {
            title: 'File:En-uk-cat (2).ogg',
            imageinfo: [
              {
                url: 'https://upload.wikimedia.org/x/En-uk-cat_(2).ogg',
                descriptionurl: 'https://commons.wikimedia.org/wiki/File:En-uk-cat_(2).ogg',
                extmetadata: { License: { value: 'cc-by-sa-3.0' }, LicenseShortName: { value: 'CC BY-SA 3.0' }, Artist: { value: 'Jo' } },
              },
            ],
          },
        ],
      },
    });
    expect([...files.keys()]).toEqual(['File:En-gb-cat.ogg']);
    const file = files.get('File:En-gb-cat.ogg')!;
    expect(file.licenceCode).toBe('cc-by-sa-3.0');
    const credit = creditFor({ kind: 'words', key: 'cat', script: 'cat' }, 'uk', file);
    expect(credit).toMatchObject({ accent: 'uk', key: 'cat', author: 'Jo', licence: 'CC BY-SA 3.0' });
  });

  it('stops loudly on an answer it does not understand', () => {
    expect(() => parseCommonsQuery({ error: { code: 'ratelimited' } })).toThrow(/without a query result/);
  });
});
