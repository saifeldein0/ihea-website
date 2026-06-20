// Static-site mirror for ihea.it -> ./ihea-website
// Downloads the language splash + 4 pages x 4 languages, plus same-domain
// CSS/JS/images/fonts, then rewrites links to be relative & self-contained.
import { mkdir, writeFile, readFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ORIGIN = 'https://ihea.it';
const HOSTS = new Set(['ihea.it', 'www.ihea.it']);
const OUT = path.resolve('ihea-website');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';

const PAGE_BLOCK = ['feed', 'comments', 'wp-json', 'xmlrpc.php', 'wp-login.php', 'amp', 'embed'];
const pageQueue = [];
const seenPages = new Set();
const assetQueue = [];
const seenAssets = new Set();
const downloaded = new Set(); // raw pathnames saved to disk

function sameHost(u) { try { return HOSTS.has(new URL(u).host); } catch { return false; } }

// raw (still %-encoded) pathname -> local file path
function localPathFor(pathname) {
  let p = pathname;
  if (p.endsWith('/')) p += 'index.html';
  else if (!path.extname(p)) p += '/index.html';
  return p.replace(/^\//, '');
}

function absolutize(ref, base) {
  try { return new URL(ref, base).href; } catch { return null; }
}

function enqueuePage(u) {
  const url = new URL(u);
  const key = url.pathname;
  if (seenPages.has(key)) return;
  const segs = url.pathname.split('/').filter(Boolean);
  if (segs.some(s => PAGE_BLOCK.includes(s))) return;
  // splash (0 segs) or /<lang>/<slug>/ (2 segs)
  if (segs.length !== 0 && segs.length !== 2) return;
  if (segs.length === 2 && !['en', 'it', 'fr', 'ar'].includes(segs[0])) return;
  seenPages.add(key);
  pageQueue.push(url.href.split('#')[0]);
}

function enqueueAsset(u) {
  const url = new URL(u);
  const key = url.pathname; // ignore query for de-dup
  if (seenAssets.has(key)) return;
  seenAssets.add(key);
  assetQueue.push(url.href);
}

async function save(rawPathname, buf) {
  const rel = localPathFor(rawPathname);
  const full = path.join(OUT, decodeURIComponent(rel));
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, buf);
  downloaded.add(rawPathname);
  return rel;
}

async function fetchBuf(u) {
  const res = await fetch(u, { headers: { 'User-Agent': UA } , redirect: 'follow'});
  if (!res.ok) throw new Error(`${res.status} ${u}`);
  return Buffer.from(await res.arrayBuffer());
}

// Extract asset + page URLs from HTML
function harvestHtml(html, baseUrl) {
  const assets = [];
  const pages = [];
  const attrRe = /(?:href|src|data-src)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = attrRe.exec(html))) {
    const abs = absolutize(m[1], baseUrl);
    if (!abs || !sameHost(abs)) continue;
    const ext = path.extname(new URL(abs).pathname).toLowerCase();
    if (/\.(css|js|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|otf|eot|mp4|webm|pdf)$/i.test(ext)) assets.push(abs);
    else pages.push(abs);
  }
  // srcset
  const ssRe = /srcset\s*=\s*["']([^"']+)["']/gi;
  while ((m = ssRe.exec(html))) {
    for (const part of m[1].split(',')) {
      const url = part.trim().split(/\s+/)[0];
      const abs = absolutize(url, baseUrl);
      if (abs && sameHost(abs)) assets.push(abs);
    }
  }
  // url(...) in inline styles / style blocks
  const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
  while ((m = urlRe.exec(html))) {
    const abs = absolutize(m[1], baseUrl);
    if (abs && sameHost(abs)) assets.push(abs);
  }
  return { assets, pages };
}

function harvestCss(css, baseUrl) {
  const assets = [];
  let m;
  const urlRe = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
  while ((m = urlRe.exec(css))) {
    if (m[1].startsWith('data:')) continue;
    const abs = absolutize(m[1], baseUrl);
    if (abs && sameHost(abs)) assets.push(abs);
  }
  const impRe = /@import\s+["']([^"']+)["']/gi;
  while ((m = impRe.exec(css))) {
    const abs = absolutize(m[1], baseUrl);
    if (abs && sameHost(abs)) assets.push(abs);
  }
  return assets;
}

// ---- Pass 1: crawl pages ----
['/', '/en/home/', '/it/casa/', '/fr/accueil/', '/ar/%D8%A7%D9%84%D8%B1%D8%A6%D9%8A%D8%B3%D9%8A%D8%A9/']
  .forEach(p => enqueuePage(ORIGIN + p));

const htmlFiles = []; // {rawPathname, baseUrl}
while (pageQueue.length) {
  const u = pageQueue.shift();
  try {
    const buf = await fetchBuf(u);
    const html = buf.toString('utf8');
    const rawPath = new URL(u).pathname || '/';
    await save(rawPath, buf);
    htmlFiles.push({ rawPathname: rawPath, baseUrl: u });
    const { assets, pages } = harvestHtml(html, u);
    pages.forEach(enqueuePage);
    assets.forEach(enqueueAsset);
    console.log('PAGE', u);
  } catch (e) { console.log('FAIL page', u, e.message); }
}

// ---- Pass 2: download assets (CSS may pull more) ----
const cssFiles = [];
while (assetQueue.length) {
  const u = assetQueue.shift();
  try {
    const buf = await fetchBuf(u);
    const rawPath = new URL(u).pathname;
    await save(rawPath, buf);
    if (/\.css$/i.test(rawPath)) {
      cssFiles.push({ rawPathname: rawPath, baseUrl: u });
      harvestCss(buf.toString('utf8'), u).forEach(enqueueAsset);
    }
    console.log('ASSET', rawPath);
  } catch (e) { console.log('FAIL asset', u, e.message); }
}

console.log(`\nDownloaded ${downloaded.size} resources. Rewriting links...`);

// ---- Pass 3: rewrite same-host URLs -> relative ----
function relFromTo(fromRaw, toRaw) {
  const fromLocal = localPathFor(fromRaw);
  const toLocal = localPathFor(toRaw);
  let r = path.relative(path.dirname(fromLocal), toLocal).split(path.sep).join('/');
  if (!r.startsWith('.')) r = './' + r;
  return r;
}

function rewrite(content, fromRaw) {
  // replace absolute, protocol-relative and root-relative ihea.it URLs
  return content.replace(/(["'(\s])((?:https?:)?\/\/(?:www\.)?ihea\.it|)(\/[^"')\s]*)/gi, (full, pre, host, p) => {
    // only rewrite if it's a same-host ref: either host matched, or root-relative with no host AND pre indicates attr/url context
    if (!host && !/^\/(en|it|fr|ar|wp-content|wp-includes|wp-json)?/i.test(p)) return full;
    const raw = p.split('#')[0].split('?')[0];
    if (!downloaded.has(raw) && !downloaded.has(raw.replace(/\/$/, '/'))) {
      // try as page index
      if (!downloaded.has(raw)) return full;
    }
    if (!downloaded.has(raw)) return full;
    const frag = p.includes('#') ? '#' + p.split('#')[1] : '';
    return pre + relFromTo(fromRaw, raw) + frag;
  });
}

for (const f of [...htmlFiles, ...cssFiles]) {
  const local = path.join(OUT, decodeURIComponent(localPathFor(f.rawPathname)));
  if (!existsSync(local)) continue;
  let c = await readFile(local, 'utf8');
  c = rewrite(c, f.rawPathname);
  await writeFile(local, c);
}
console.log('Done. Output in', OUT);
