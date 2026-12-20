#!/usr/bin/env node
/**
 * Audiomorphic i18n — genera los diccionarios incluidos en la app.
 *
 * Lee i18n/source.es.json y escribe i18n/locales/<idioma>.json con la traducción
 * de cada texto. Es incremental: solo traduce los textos que aún faltan, así que
 * después de añadir textos nuevos basta con volver a correr extract + translate.
 *
 * Uso:
 *   node scripts/i18n/translate.mjs            # todos los idiomas incluidos
 *   node scripts/i18n/translate.mjs en fr      # solo algunos
 *
 * Los marcadores {0}, {1}… se validan: si la traducción los pierde, ese texto se
 * omite y la app lo muestra en español en vez de romperlo.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SOURCE = path.join(ROOT, 'i18n', 'source.es.json');
const OUT_DIR = path.join(ROOT, 'i18n', 'locales');

// Debe coincidir con BUNDLED_LANGUAGES en lib/i18n/languages.ts
const BUNDLED = ['en', 'pt', 'fr', 'de', 'it', 'ca', 'nl', 'pl', 'ru', 'uk', 'tr', 'ar', 'hi', 'zh-CN', 'ja', 'ko', 'id'];

const endpoint = (from, to) => `https://translate.googleapis.com/translate_a/t?client=gtx&sl=${from}&tl=${encodeURIComponent(to)}`;
const MAX_CHARS = 3500;
const MAX_ITEMS = 60;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const placeholders = (s) => (s.match(/\{\d+\}/g) || []).sort().join(',');

async function translateBatch(lang, texts, from = 'es') {
  const body = new URLSearchParams();
  texts.forEach((t) => body.append('q', t));
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(endpoint(from, lang), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body,
      });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      // Respuesta: ["t1","t2"] o [["t1","es"],…] o "t1" para una sola cadena
      const arr = Array.isArray(data) ? data : [data];
      return arr.map((x) => (Array.isArray(x) ? x[0] : x));
    } catch (err) {
      const wait = 1500 * 2 ** attempt;
      console.warn(`  [${lang}] ${err.message}; reintento en ${wait} ms`);
      await sleep(wait);
    }
  }
  throw new Error(`[${lang}] no se pudo traducir el lote`);
}

async function run(lang, source) {
  const file = path.join(OUT_DIR, `${lang}.json`);
  const dict = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const missing = source.filter((s) => !(s in dict));
  console.log(`${lang}: ${missing.length} textos por traducir`);
  let i = 0;
  while (i < missing.length) {
    const batch = [];
    let chars = 0;
    while (i < missing.length && batch.length < MAX_ITEMS && chars + missing[i].length < MAX_CHARS) {
      chars += missing[i].length;
      batch.push(missing[i++]);
    }
    if (!batch.length) batch.push(missing[i++]); // texto muy largo, solo
    const out = await translateBatch(lang, batch);
    batch.forEach((src, k) => {
      let t = typeof out[k] === 'string' ? out[k].trim() : '';
      // Respeta la mayúscula inicial de las etiquetas ("Tritono" -> "Tritone", no "tritone")
      const s0 = src.match(/\p{L}/u)?.[0];
      const tIdx = t.search(/\p{L}/u);
      if (s0 && s0 !== s0.toLowerCase() && tIdx >= 0 && t[tIdx] !== t[tIdx].toUpperCase()) {
        t = t.slice(0, tIdx) + t[tIdx].toUpperCase() + t.slice(tIdx + 1);
      }
      if (t && placeholders(t) === placeholders(src)) dict[src] = t;
      else dict[src] = null; // marcado como intraducible: se muestra en español
    });
    await sleep(250);
  }
  // Etiquetas cortas ambiguas en español ("Detener" -> "arrestar"): las que
  // tienen corrección manual en inglés se traducen desde ese inglés revisado.
  const ovDir0 = path.join(ROOT, 'i18n', 'overrides');
  const enOvFile = path.join(ovDir0, 'en.json');
  if (lang !== 'en' && fs.existsSync(enOvFile)) {
    const enOv = JSON.parse(fs.readFileSync(enOvFile, 'utf8'));
    // _pivot.json: frase inglesa con más contexto solo para traducir ("Estación" -> "Radio station")
    const pivotFile = path.join(ovDir0, '_pivot.json');
    if (fs.existsSync(pivotFile)) Object.assign(enOv, JSON.parse(fs.readFileSync(pivotFile, 'utf8')));
    const keys = Object.keys(enOv).filter((k) => source.includes(k));
    if (keys.length) {
      const out = await translateBatch(lang, keys.map((k) => enOv[k]), 'en');
      keys.forEach((k, idx) => {
        const v = typeof out[idx] === 'string' ? out[idx].trim() : '';
        if (v && placeholders(v) === placeholders(k)) dict[k] = v;
      });
    }
  }

  // Correcciones manuales (i18n/overrides): nombres propios que no se traducen
  // y etiquetas cortas que la traducción automática confunde ("Detener" ≠ "Arrest").
  const ovDir = path.join(ROOT, 'i18n', 'overrides');
  const keepFile = path.join(ovDir, '_keep.json');
  if (fs.existsSync(keepFile)) {
    for (const k of JSON.parse(fs.readFileSync(keepFile, 'utf8'))) if (k in dict) dict[k] = k;
  }
  const ovFile = path.join(ovDir, `${lang}.json`);
  if (fs.existsSync(ovFile)) Object.assign(dict, JSON.parse(fs.readFileSync(ovFile, 'utf8')));

  // Orden estable = diffs legibles. Se eliminan textos que ya no existen.
  const sorted = {};
  for (const s of source) if (s in dict) sorted[s] = dict[s];
  fs.writeFileSync(file, JSON.stringify(sorted, null, 1) + "\n");
  console.log(`${lang}: listo`);
}

const source = JSON.parse(fs.readFileSync(SOURCE, 'utf8'));
fs.mkdirSync(OUT_DIR, { recursive: true });
const langs = process.argv.slice(2).length ? process.argv.slice(2) : BUNDLED;
for (const lang of langs) {
  await run(lang, source);
}
