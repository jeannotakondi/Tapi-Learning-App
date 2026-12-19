// Shared by the ElevenLabs generator and the take picker: where files live, the
// record of generated clips (public/audio/generated.json), the manifest and the
// listening page.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Accent, ClipKind } from '../../src/audio/files';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const audioDir = join(root, 'public', 'audio');
export const reviewDir = join(root, 'audio-review');
const generatedFile = join(audioDir, 'generated.json');
const FORMATS = ['.mp3', '.m4a', '.ogg'];

export interface GeneratedClip {
  accent: Accent;
  kind: ClipKind;
  key: string;
  /** What was sent to ElevenLabs. */
  text: string;
  voice: string;
  model: string;
  takes: number;
  /** The take in the app. Unset while a voiced sound waits for a person to pick one. */
  take?: number;
  /**
   * ready: as generated. trimmed: "uh" cut off. check-by-ear: a stop or hum kept short, in the
   * app but a person should listen. needs-listening: not in the app yet. picked: chosen by ear.
   */
  status: 'ready' | 'trimmed' | 'check-by-ear' | 'needs-listening' | 'picked';
  generatedAt: string;
}

export const clipId = (accent: Accent, kind: ClipKind, key: string) => `${accent}/${kind}/${key}`;

export const takePath = (accent: Accent, kind: ClipKind, key: string, take: number) => join(reviewDir, accent, kind, `${key}.take${take}.mp3`);

export function existingFile(accent: Accent, kind: ClipKind, key: string): string | undefined {
  return FORMATS.map((ext) => join(audioDir, accent, kind, `${key}${ext}`)).find((f) => existsSync(f));
}

export function loadGenerated(): Record<string, GeneratedClip> {
  if (!existsSync(generatedFile)) return {};
  const data = JSON.parse(readFileSync(generatedFile, 'utf8'));
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error(`${generatedFile} should hold an object.`);
  return data;
}

/** Written to a temporary file and renamed, so a stopped run can't leave half a file. */
export function saveGenerated(clips: Record<string, GeneratedClip>) {
  const sorted = Object.fromEntries(Object.entries(clips).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(`${generatedFile}.part`, JSON.stringify(sorted, null, 2) + '\n');
  renameSync(`${generatedFile}.part`, generatedFile);
}

export function rebuildManifest() {
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'build-audio-manifest.mjs')], { stdio: 'inherit' });
  if (r.status !== 0) console.error('The audio manifest could not be rebuilt. Run npm run audio:manifest.');
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const LABEL: Record<GeneratedClip['status'], string> = {
  ready: 'In the app',
  trimmed: 'In the app, "uh" cut off',
  'check-by-ear': 'In the app, kept short: listen and pick the best take',
  picked: 'In the app, picked by ear',
  'needs-listening': 'NOT in the app: listen and pick a take',
};

/** audio-review/index.html: every take, side by side, to listen to in a browser. */
export function writeReviewPage(clips: Record<string, GeneratedClip>) {
  const rows = Object.values(clips)
    .sort((a, b) => clipId(a.accent, a.kind, a.key).localeCompare(clipId(b.accent, b.kind, b.key)))
    .map((c) => {
      const takes = Array.from({ length: c.takes }, (_, i) => i + 1)
        .filter((t) => existsSync(takePath(c.accent, c.kind, c.key, t)))
        .map((t) => {
          const src = relative(reviewDir, takePath(c.accent, c.kind, c.key, t));
          const chosen = c.take === t ? ' class="chosen"' : '';
          return `<span${chosen}>Take ${t} <audio controls preload="none" src="${escape(src)}"></audio></span>`;
        })
        .join(' ');
      const pick = c.kind === 'sounds' ? `<code>npm run audio:pick -- ${c.accent} ${escape(c.key)} &lt;take&gt;</code>` : '';
      return `<tr class="${c.status}"><td>${c.accent.toUpperCase()}</td><td>${c.kind}</td><td><b>${escape(c.key)}</b><br><small>${escape(c.text)}</small></td><td>${LABEL[c.status]}</td><td>${takes}<br>${pick}</td></tr>`;
    });
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Tapi audio review</title>
<style>body{font:15px system-ui,sans-serif;margin:24px}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:6px;vertical-align:top}
.needs-listening td{background:#fff3e0}.chosen{outline:2px solid #2e7d32;border-radius:6px;padding:2px}audio{height:32px;vertical-align:middle}code{font-size:12px}</style></head>
<body><h1>Tapi audio review</h1><p>Every generated take. The take outlined in green is the one in the app. Orange rows aren't in the app yet: listen, then run the command shown with the best take number. Listen for an "uh" after each sound: a sound must end cleanly.</p>
<table><tr><th>Accent</th><th>Set</th><th>Clip</th><th>Status</th><th>Takes</th></tr>${rows.join('\n')}</table></body></html>\n`;
  writeFileSync(join(reviewDir, 'index.html'), html);
}
