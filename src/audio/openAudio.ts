// Rules for importing openly licensed word recordings from Wikimedia Commons.
// Pure functions only: scripts/import-open-audio.ts does the network and file work.
import type { Accent, AudioCredit, RequiredClip } from './files';

export const COMMONS_API = 'https://commons.wikimedia.org/w/api.php';

/**
 * Wiktionary names its pronunciation files by accent: "En-uk-cat.ogg" is a
 * British speaker, "En-us-cat.ogg" an American one. Other English recordings
 * (Lingua Libre and so on) don't say the accent in the name, so they are left out.
 */
const PREFIXES: Record<Accent, string[]> = {
  uk: ['En-uk-', 'En-gb-'],
  us: ['En-us-'],
};

/** Commons file titles that could hold this word in this accent, best first. */
export function commonsCandidates(word: string, accent: Accent): string[] {
  const spellings = [...new Set([word, word.toLowerCase()])];
  return PREFIXES[accent].flatMap((prefix) => spellings.map((s) => `File:${prefix}${s}.ogg`));
}

/** Only single words are on Wiktionary. Sounds, blends, Tapi's lines and story pages need a person to record them. */
export function importableWords(clips: RequiredClip[]): RequiredClip[] {
  return clips.filter((c) => c.kind === 'words' && /^[A-Za-z']+$/.test(c.script));
}

/**
 * Licences Tapi may ship: public domain, CC0, CC BY and CC BY-SA (any version).
 * Anything else, including non-commercial (NC) and no-derivatives (ND) licences, is refused.
 * Takes the machine-readable "License" code from Commons, such as "cc-by-sa-3.0".
 */
export function acceptedLicence(code: string | undefined): boolean {
  if (!code) return false;
  const c = code.trim().toLowerCase();
  // Public domain worldwide only. Codes such as pd-us-* or pd-ineligible-usonly are US-only, so refused.
  if (/^(cc0|pd|pd-self|pd-author|pd-user|pd-old(-\d+)?)$/.test(c)) return true;
  // CC BY or BY-SA, one version or several ("cc-by-sa-3.0,2.5,2.0,1.0"), with an optional country port ("-nl").
  return /^cc-by(-sa)?-\d\.\d(,\d\.\d)*(-[a-z]+)?$/.test(c);
}

/** Only web links go in the credits page. Anything else (a javascript: link, say) is dropped. */
export function webLink(url: string | undefined): string {
  return url && /^https?:\/\//i.test(url) ? url : '';
}

/** Commons gives the author as HTML ("<a href=...>Name</a>"). Keep the text. */
export function plainText(html: string | undefined): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The parts of a Commons "imageinfo" answer the importer uses. */
export interface CommonsFile {
  title: string;
  url: string;
  descriptionUrl: string;
  licenceCode?: string;
  licenceName?: string;
  licenceUrl?: string;
  artist?: string;
  /** How the author asked to be credited, when they did. Takes priority over artist. */
  attribution?: string;
}

/** Turns one page of a Commons API answer (formatversion=2) into files by the title that was asked for. */
export function parseCommonsQuery(answer: any): Map<string, CommonsFile> {
  const query = answer?.query;
  if (!query) throw new Error(`Commons answered without a query result: ${JSON.stringify(answer).slice(0, 300)}`);
  // Map each title Commons rewrote (normalised or redirected) back to the one asked for.
  const askedFor = new Map<string, string>();
  for (const step of [...(query.normalized ?? []), ...(query.redirects ?? [])]) {
    askedFor.set(step.to, askedFor.get(step.from) ?? step.from);
  }
  const files = new Map<string, CommonsFile>();
  for (const page of query.pages ?? []) {
    const info = page.imageinfo?.[0];
    if (page.missing || !info?.url) continue;
    const meta = info.extmetadata ?? {};
    files.set(askedFor.get(page.title) ?? page.title, {
      title: page.title,
      url: info.url,
      descriptionUrl: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
      licenceCode: meta.License?.value,
      licenceName: meta.LicenseShortName?.value,
      licenceUrl: meta.LicenseUrl?.value,
      artist: meta.Artist?.value,
      attribution: meta.Attribution?.value,
    });
  }
  return files;
}

export const CHANGES = 'Converted to MP3, silence trimmed and volume levelled.';

export function creditFor(clip: RequiredClip, accent: Accent, file: CommonsFile): AudioCredit {
  return {
    accent,
    kind: clip.kind,
    key: clip.key,
    word: clip.script,
    source: file.title,
    sourceUrl: webLink(file.descriptionUrl),
    // CC BY asks for credit in the way the author requested. Commons keeps that in "Attribution".
    author: plainText(file.attribution) || plainText(file.artist) || 'Unknown (see source page)',
    licence: file.licenceName || file.licenceCode || '',
    licenceUrl: webLink(file.licenceUrl),
    changes: CHANGES,
  };
}

/** Stable order so credits.json only changes where a recording changed. */
export function sortCredits(credits: AudioCredit[]): AudioCredit[] {
  return [...credits].sort((a, b) => `${a.accent}/${a.kind}/${a.key}`.localeCompare(`${b.accent}/${b.kind}/${b.key}`));
}
