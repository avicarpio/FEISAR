/* Copies the public files into dist/ for Cloudflare Pages: `npm run build`.

   A new version reaches Cloudflare's servers over a few seconds, and in that time one visit can get old and new files
   mixed. So the code of every version gets a folder of its own, named after its contents: v/<hash>/js and v/<hash>/css.
   A page can only load the code it was built with. Pictures and models named in full in the code get their own hash. */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist';
const hash = (...parts) => { const h = createHash('sha256'); parts.forEach(p => h.update(p)); return h.digest('hex').slice(0, 10); };
const files = dir => readdirSync(dir).sort().flatMap(f => statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : join(dir, f));

const seen = {};
const stamp = text => text.replace(/(?<![\w/])assets\/(?!vendor\/|fonts\/)[\w./-]+\.(?:glb|webp|svg)\b/g, p => existsSync(p) ? `${p}?${seen[p] ??= hash(readFileSync(p))}` : p);

const code = [...files('js'), ...files('css')].map(f => {
  let text = readFileSync(f, 'utf8');
  if (f.endsWith('.js')) text = stamp(text);
  if (f.endsWith('.css')) text = text.replaceAll('url("../assets/', 'url("../../../assets/');
  return [f, text];
});
const V = `v/${hash(...code.flat())}`;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const [f, text] of code) { const to = join(OUT, V, f); mkdirSync(join(to, '..'), { recursive: true }); writeFileSync(to, text); }
cpSync('assets', join(OUT, 'assets'), { recursive: true });
for (const f of ['_headers', 'og.jpg', '404.html', 'favicon.ico', 'favicon.svg', 'apple-touch-icon.png']) cpSync(f, join(OUT, f));

const page = stamp(readFileSync('index.html', 'utf8')).replace(/(href|src)="(css|js)\//g, `$1="${V}/$2/`);
for (const [, f] of page.matchAll(/(?:href|src)="((?:v|assets)\/[^"?]+)/g)) if (!existsSync(join(OUT, f))) throw new Error(`index.html names a file that is not there: ${f}`);
writeFileSync(join(OUT, 'index.html'), page);
console.log(`dist/ ready: ${V}, ${files(OUT).length} files`);
