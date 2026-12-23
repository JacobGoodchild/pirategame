// Lists every file the site needs, with a fingerprint of each, inside sw.js.
// Run after changing anything:  node tools/stamp.mjs   (--check only looks)
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const hash = (data) => createHash('sha256').update(data).digest('hex');
const files = ['index.html', 'print.html', 'manifest.webmanifest'].filter((f) => readdirSync(root).includes(f));
for (const dir of ['css', 'fonts', 'icons', 'js']) {
  for (const name of readdirSync(new URL(`${dir}/`, root)).sort()) {
    if (!name.endsWith('.txt')) files.push(`${dir}/${name}`);
  }
}
const list = files.map((f) => `  '${f}': '${hash(readFileSync(new URL(f, root))).slice(0, 16)}',`).join('\n');
const swUrl = new URL('sw.js', root);
const before = readFileSync(swUrl, 'utf8');
const outside = before.replace(/\/\* stamp:start \*\/[^]*\/\* stamp:end \*\//, '');
const block = `/* stamp:start */\nconst VERSION = '${hash(list + outside).slice(0, 12)}';\nconst FILES = {\n${list}\n};\n/* stamp:end */`;
const after = before.replace(/\/\* stamp:start \*\/[^]*\/\* stamp:end \*\//, block);
if (process.argv.includes('--check')) {
  if (before !== after) { console.error('sw.js is out of date: run node tools/stamp.mjs'); process.exit(1); }
} else {
  writeFileSync(swUrl, after);
  console.log(`Stamped ${files.length} files`);
}
