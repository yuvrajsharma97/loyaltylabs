// Builds public/fonts/material-symbols.woff2: a Material Symbols Outlined font
// containing ONLY the icons this app uses, so it is tiny, self-hosted and
// preloaded (no blank/text flash on a cold load).
//
// Run `npm run icons` after adding a new icon name anywhere in src/. An icon
// missing from the font renders as a blank box.
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src');
const outFile = join(root, 'public', 'fonts', 'material-symbols.woff2');

const files = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(jsx?|tsx?)$/.test(entry)) files.push(full);
  }
};
walk(srcDir);

const names = new Set();
const quoted = /['"]([a-z][a-z0-9_]*)['"]/g;
const add = (text) => {
  for (const m of text.matchAll(quoted)) names.add(m[1]);
};

for (const file of files) {
  const code = readFileSync(file, 'utf8');
  // <Icon name="x" />, icon="x"
  for (const m of code.matchAll(/\b(?:name|icon)=["']([a-z][a-z0-9_]*)["']/g)) names.add(m[1]);
  // name={cond ? 'a' : 'b'}, icon={...}
  for (const m of code.matchAll(/\b(?:name|icon)=\{([^}]*)\}/g)) add(m[1]);
  // { icon: 'x' } in data arrays, icon = 'x' defaults
  for (const m of code.matchAll(/\bicon\s*[:=]\s*['"]([a-z][a-z0-9_]*)['"]/g)) names.add(m[1]);
  // raw <span className="material-symbols-outlined ...">x</span>
  for (const m of code.matchAll(/material-symbols-outlined[^>]*>\s*([a-z][a-z0-9_]*)\s*</g)) names.add(m[1]);
}

// A stray non-icon string (e.g. 'joined' from a ternary) is harmless: Google
// simply has no glyph for it.
const list = [...names].sort();
console.log(`Found ${list.length} icons:\n  ${list.join(', ')}`);

const cssUrl =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..24,300..500,0..1,0' +
  `&icon_names=${list.join(',')}&display=block`;
// A modern browser UA makes Google serve woff2.
const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

const cssRes = await fetch(cssUrl, { headers: { 'User-Agent': ua } });
if (!cssRes.ok) throw new Error(`Google Fonts CSS request failed: ${cssRes.status} ${await cssRes.text()}`);
const css = await cssRes.text();
const fontUrl = css.match(/url\((https:[^)]+)\)/)?.[1];
if (!fontUrl) throw new Error(`No font URL in response:\n${css}`);

const fontRes = await fetch(fontUrl);
if (!fontRes.ok) throw new Error(`Font download failed: ${fontRes.status}`);
const buf = Buffer.from(await fontRes.arrayBuffer());
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, buf);
console.log(`Wrote ${outFile} (${(buf.length / 1024).toFixed(1)} KB)`);
