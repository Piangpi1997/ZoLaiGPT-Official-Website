#!/usr/bin/env node
// Adds reviewed Zomi (Tedim) strings to assets/js/translations.js.
// Fill the zomi_final column in docs/i18n/zomi-home-draft.csv (leave it empty to keep English),
// then run:  node tools/apply-zomi-translations.mjs
// Only rows with a zomi_final value are added. The zomi_draft column is never used.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSV = path.join(ROOT, 'docs/i18n/zomi-home-draft.csv');
const TR = path.join(ROOT, 'assets/js/translations.js');

function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; if (row.some(v => v !== '')) rows.push(row); row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const [head, ...rows] = parseCSV(fs.readFileSync(CSV, 'utf8'));
const iKey = head.indexOf('key'), iFinal = head.indexOf('zomi_final');
const add = {};
for (const r of rows) if ((r[iFinal] || '').trim()) add[r[iKey]] = r[iFinal].trim();
const n = Object.keys(add).length;
if (!n) { console.log('No zomi_final values filled in; nothing to add.'); process.exit(0); }

const START = '\n// Reviewed Zomi strings added by tools/apply-zomi-translations.mjs\n';
let src = fs.readFileSync(TR, 'utf8');
const i = src.indexOf(START);
let prev = {};
if (i >= 0) {
  const m = src.slice(i).match(/Object\.assign\(translations\.zom,(\{[\s\S]*\})\);/);
  if (m) prev = JSON.parse(m[1]);
  src = src.slice(0, i);
}
const all = {...prev, ...add};
src = src.replace(/\s*$/, '\n') + START + `Object.assign(translations.zom,${JSON.stringify(all)});\n`;
fs.writeFileSync(TR, src);
console.log(`Added ${n} Zomi strings (${Object.keys(all).length} in total from the review file).`);
