// Builds public/js/messages.js from _data/messages.json and
// scripts/messages-runtime.js. Only entries with "client": true go to the
// browser, so pages load only the words they can show.
//
//   node scripts/build-messages.js           write public/js/messages.js
//   node scripts/build-messages.js --check   fail if it is out of date
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = join(root, '_data/messages.json');
const runtimePath = join(root, 'scripts/messages-runtime.js');
const outPath = join(root, 'public/js/messages.js');

const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const entries = {};
for (const [key, entry] of Object.entries(catalog.entries)) {
  if (!entry.client) continue;
  const { type, severity, title, text, action, one } = entry;
  entries[key] = Object.fromEntries(Object.entries({ type, severity, title, text, action, one }).filter(([, v]) => v !== undefined));
}
const { tones, kinds } = catalog.scanStates;
const client = { severities: catalog.severities, scanStates: { tones, kinds }, entries };

const runtime = readFileSync(runtimePath, 'utf8');
if (!runtime.includes('__CATALOG__')) throw new Error('messages-runtime.js has no __CATALOG__ marker');
const body = runtime
  .replace(/^\/\/ Source for public\/js\/messages\.js[\s\S]*?writes public\/js\/messages\.js\.\n\/\/\n/, '')
  .replace('__CATALOG__', JSON.stringify(client));
const out = '// Built by scripts/build-messages.js from _data/messages.json. Do not edit:\n'
  + '// change the catalog or scripts/messages-runtime.js in ScanGov/components, then rebuild.\n'
  + body;

if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(outPath, 'utf8'); } catch {}
  if (current !== out) {
    console.error('public/js/messages.js is out of date. Run: node scripts/build-messages.js');
    process.exit(1);
  }
  console.log('public/js/messages.js is up to date (' + Object.keys(entries).length + ' client messages).');
} else {
  writeFileSync(outPath, out);
  console.log('Wrote public/js/messages.js (' + Object.keys(entries).length + ' client messages, ' + Buffer.byteLength(out) + ' bytes).');
}
