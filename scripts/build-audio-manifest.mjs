// Scans public/audio/<accent>/<set> and writes public/audio/manifest.json, so
// the app knows which recordings exist in each accent. Run after adding audio:
// npm run audio:manifest
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';

const root = join(import.meta.dirname, '..', 'public', 'audio');
const accents = ['uk', 'us'];
const kinds = ['sounds', 'words', 'blends', 'tapi', 'stories'];
const formats = ['.mp3', '.m4a', '.ogg'];
const manifest = {};
const counts = {};

for (const accent of accents) {
  manifest[accent] = {};
  counts[accent] = 0;
  for (const kind of kinds) {
    const dir = join(root, accent, kind);
    const entries = {};
    // When one clip exists in several formats, the earliest in `formats` wins (MP3 first).
    const rank = (file) => formats.indexOf(parse(file).ext.toLowerCase());
    for (const file of (existsSync(dir) ? readdirSync(dir) : []).filter((f) => rank(f) !== -1).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))) {
      const { name } = parse(file);
      if (entries[name]) continue;
      entries[name] = file;
      counts[accent]++;
    }
    manifest[accent][kind] = entries;
  }
}

// Recordings left in the old layout (public/audio/<set>/) would be silently ignored. Say so.
const stray = kinds.filter((kind) => {
  const dir = join(root, kind);
  return existsSync(dir) && readdirSync(dir).some((f) => formats.includes(parse(f).ext.toLowerCase()));
});
if (stray.length) {
  console.error(`Recordings found in the old layout: ${stray.map((k) => `public/audio/${k}/`).join(', ')}`);
  console.error('Move each into public/audio/uk/<set>/ or public/audio/us/<set>/ and run this again.');
  process.exit(1);
}

writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`audio manifest: ${counts.uk} UK and ${counts.us} US recordings`);
