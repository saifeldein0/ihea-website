// Patch pass: download any still-missing same-host assets, then rewrite
// remaining ihea.it links (incl. decoded Arabic slugs) to relative.
import { mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('ihea-website');
const HOST_RE = /(?:https?:)?\/\/(?:www\.)?ihea\.it/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36';

async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(f));
    else if (/\.(html|css)$/i.test(e.name)) out.push(f);
  }
  return out;
}

function localPathFor(decodedPathname) {
  let p = decodedPathname;
  if (p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p)) p += '/index.html';
  return p.replace(/^\//, '');
}
const ASSET_EXT = /\.(css|js|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|otf|eot|mp4|webm|pdf)$/i;

const files = await walk(OUT);

// 1) Find every ihea.it URL, download missing assets
const urlRe = /(?:https?:)?\/\/(?:www\.)?ihea\.it(\/[^"')\s>]*)/gi;
const missing = new Set();
for (const f of files) {
  const c = await readFile(f, 'utf8');
  let m;
  while ((m = urlRe.exec(c))) {
    const raw = m[1].split('#')[0].split('?')[0];
    const decoded = decodeURIComponent(raw);
    if (!ASSET_EXT.test(decoded)) continue;
    if (!existsSync(path.join(OUT, localPathFor(decoded)))) missing.add(raw);
  }
}
for (const raw of missing) {
  try {
    const res = await fetch('https://ihea.it' + raw, { headers: { 'User-Agent': UA } });
    if (!res.ok) { console.log('skip', res.status, raw); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    const full = path.join(OUT, localPathFor(decodeURIComponent(raw)));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, buf);
    console.log('GOT', raw);
  } catch (e) { console.log('FAIL', raw, e.message); }
}

// 2) Rewrite every ihea.it URL whose target now exists locally -> relative
let edits = 0;
for (const f of files) {
  let c = await readFile(f, 'utf8');
  const before = c;
  c = c.replace(urlRe, (full, p) => {
    const frag = p.includes('#') ? '#' + p.split('#')[1] : '';
    const raw = p.split('#')[0];
    const decoded = decodeURIComponent(raw.split('?')[0]);
    const targetRel = localPathFor(decoded);
    if (!existsSync(path.join(OUT, targetRel))) return full; // leave absolute (feeds, wp-json, etc.)
    const fromRel = path.relative(OUT, f).split(path.sep).join('/');
    let r = path.relative(path.dirname(fromRel), targetRel).split(path.sep).join('/');
    if (!r.startsWith('.')) r = './' + r;
    return r + frag;
  });
  if (c !== before) { await writeFile(f, c); edits++; }
}
console.log(`Downloaded ${missing.size} missing assets, rewrote links in ${edits} files.`);
