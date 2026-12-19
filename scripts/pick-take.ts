// Puts a chosen take of a generated clip into the app, after listening to it.
//   npm run audio:pick -- uk b 2      (accent, sound, take number)
//   npm run audio:pick -- us cat 1 --kind words
import { copyFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import type { Accent, ClipKind } from '../src/audio/files';
import { audioDir, clipId, loadGenerated, rebuildManifest, saveGenerated, takePath, writeReviewPage } from './lib/generated';

const [accent, key, takeText] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const kindIndex = process.argv.indexOf('--kind');
const kind = (kindIndex === -1 ? 'sounds' : process.argv[kindIndex + 1]) as ClipKind;
const take = Number(takeText);

function fail(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

if (accent !== 'uk' && accent !== 'us') fail('Usage: npm run audio:pick -- <uk|us> <key> <take> [--kind sounds|words|tapi|stories]');
const generated = loadGenerated();
const id = clipId(accent as Accent, kind, key ?? '');
const clip = generated[id];
if (!clip) fail(`${id} wasn't generated. Check the accent, the key and --kind.`);
if (!(take >= 1 && take <= clip.takes)) fail(`${id} has takes 1 to ${clip.takes}.`);
const source = takePath(clip.accent, kind, key, take);
if (!existsSync(source)) fail(`Take ${take} of ${id} isn't in audio-review/ any more. Generate it again with --refresh.`);

const target = join(audioDir, clip.accent, kind, `${key}.mp3`);
copyFileSync(source, `${target}.part`);
renameSync(`${target}.part`, target);
generated[id] = { ...clip, take, status: 'picked' };
saveGenerated(generated);
rebuildManifest();
writeReviewPage(generated);
console.log(`${id}: take ${take} is now in the app.`);
