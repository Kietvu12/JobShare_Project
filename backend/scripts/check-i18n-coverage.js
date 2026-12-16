/**
 * Liệt kê message tiếng Việt (message:/error:/new Error/throw) trong backend/src chưa có bản dịch en/ja.
 *
 * Chạy: node scripts/check-i18n-coverage.js [--lang=en|ja] [--limit=N] [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { translateViMessage } from '../src/i18n/dictionary.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(__dirname, '../src');
const VI_CHARS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const LITERAL_AFTER_KEY =
  /(?:message|error|msg|detail)\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1|new\s+Error\(\s*(['"`])((?:\\.|(?!\3).)*)\3|throw\s+['"`]((?:\\.|[^'"`])*)['"`]/g;

function parseArgs() {
  const args = Object.fromEntries(
    process.argv.slice(2).map((a) => {
      const [k, v] = a.replace(/^--/, '').split('=');
      return [k, v ?? true];
    })
  );
  return { lang: args.lang || 'en', limit: Number(args.limit) || 0, json: Boolean(args.json) };
}

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'i18n' || entry.name === 'node_modules') continue;
      walk(full, files);
    } else if (entry.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

function main() {
  const { lang, limit, json } = parseArgs();
  const missing = new Map();
  let total = 0;

  for (const file of walk(SRC)) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(SRC, file).replace(/\\/g, '/');
    for (const m of text.matchAll(LITERAL_AFTER_KEY)) {
      const literal = m[2] ?? m[4] ?? m[5];
      if (!literal || !VI_CHARS.test(literal)) continue;
      if (literal.includes('${')) continue; // template động: cần xử lý riêng
      total += 1;
      if (translateViMessage(literal, lang) === literal) {
        const entry = missing.get(literal) || { count: 0, files: new Set() };
        entry.count += 1;
        entry.files.add(rel);
        missing.set(literal, entry);
      }
    }
  }

  const rows = [...missing.entries()]
    .map(([message, v]) => ({ message, count: v.count, files: [...v.files].slice(0, 3) }))
    .sort((a, b) => b.count - a.count);
  const shown = limit > 0 ? rows.slice(0, limit) : rows;

  if (json) {
    console.log(JSON.stringify({ lang, totalLiterals: total, untranslated: rows.length, rows: shown }, null, 2));
    return;
  }
  console.log(`[i18n] lang=${lang} literals=${total} untranslated(unique)=${rows.length}`);
  for (const r of shown) {
    console.log(`- (${r.count}x) ${r.message}  [${r.files.join(', ')}]`);
  }
}

main();
