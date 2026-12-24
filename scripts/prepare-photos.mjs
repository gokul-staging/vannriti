// Only this small, reviewed selection of Instagram stills goes on the site.
// The existing WebPs in docs/ are ready to publish. Re-run after a fresh archive
// with Node, cwebp (libwebp) and FFmpeg to rebuild the chosen sources.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'archive/instagram');
const dest = join(root, 'docs/assets/looks');
const posts = JSON.parse(readFileSync(join(source, 'posts.json'), 'utf8'));

const selection = [
  // Name, Instagram shortcode, one-based slide index, responsive width.
  ['panithuli', 'DezjMLdmY7y', 3, 1440],
  ['panithuli-small', 'DezjMLdmY7y', 3, 780],
  ['panithuli-print', 'De6n_-TmSWU', 1, 980],
  ['kumkum', 'De_-RHqmdT0', 3],
  ['kumkum-print', 'DfB3QbZmWEb', 1, 980],
  ['aazhi', 'Df47gm4JUXl', 1, 1120],
  ['aazhi-collar', 'Df7VEbUmT9m', 4],
  ['manjal', 'DgIJXGLJPK1', 1],
  ['fabrics', 'Dg0UhzDT--2', 1, 720],
];
mkdirSync(dest, { recursive: true });
for (const [name, code, slide, width] of selection) {
  const item = posts.find(p => p.shortcode === code)?.media[slide - 1];
  if (!item || !['photo', 'poster'].includes(item.kind)) {
    throw new Error('Required still missing from local archive: ' + name);
  }
  const resize = width ? ['-resize', String(width), '0'] : [];
  execFileSync('cwebp', ['-quiet', '-q', '85', '-m', '5', ...resize,
    join(source, item.path), '-o', join(dest, name + '.webp')]);
}

// One clean close-up of Manjal lying on Aazhi, from the brand's own Reel.
const video = posts.find(p => p.shortcode === 'Dg29x2Wz5mL').media.find(m => m.kind === 'video');
if (!video) throw new Error('Archive the visual track of Dg29x2Wz5mL to rebuild the Manjal detail.');
const frame = execFileSync('ffmpeg', ['-v', 'error', '-ss', '6.53', '-i', join(source, video.path),
  '-frames:v', '1', '-an', '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'], { maxBuffer: 12 * 1024 * 1024 });
execFileSync('cwebp', ['-quiet', '-q', '88', '-o', join(dest, 'manjal-detail.webp'), '--', '-'], { input: frame });
