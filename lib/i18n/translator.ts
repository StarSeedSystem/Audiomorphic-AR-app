/**
 * Audiomorphic — traductor de interfaz en tiempo real.
 *
 * La interfaz está escrita en español. En lugar de reescribir cada componente,
 * este módulo observa el DOM y sustituye los textos visibles (y los atributos
 * title / placeholder / aria-label / alt) por su traducción en el idioma
 * elegido. Cambiar de idioma re-traduce todo al instante: no hace falta
 * reiniciar ni reinstalar.
 *
 * Reglas de seguridad:
 *  - Solo se traducen textos que existen en el diccionario de la app
 *    (i18n/source.es.json). Nunca se envía ni se traduce contenido del usuario
 *    (nombres de presets, chat, campos de texto…).
 *  - Se ignora todo lo que esté dentro de [translate="no"], inputs, textareas,
 *    elementos editables, <script>, <style>, <canvas> y <svg>.
 *  - React sigue siendo dueño del DOM: cuando cambia un texto, el observador
 *    vuelve a traducir el nuevo valor.
 */
import { BUNDLED_LANGUAGES, SOURCE_LANGUAGE, detectLanguage, getLanguage } from './languages';
import KEEP_AS_IS from '../../i18n/overrides/_keep.json';

type Dict = Record<string, string | null>;

const PREF_KEY = 'audiomorphic_language_v1'; // 'auto' | código
const CACHE_PREFIX = 'audiomorphic_i18n_cache_v1:';
const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'] as const;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CANVAS', 'SVG', 'CODE', 'PRE', 'IFRAME', 'VIDEO', 'AUDIO']);
// En estos se traducen los atributos (placeholder, title…) pero nunca su contenido
const ATTR_ONLY_TAGS = new Set(['TEXTAREA']);

// Diccionarios incluidos: cada idioma es un fragmento aparte que solo se
// descarga cuando se elige (no engorda el arranque de la app).
const bundledLoaders = import.meta.glob<Dict>('../../i18n/locales/*.json', { import: 'default' });
const sourceLoader = () => import('../../i18n/source.es.json').then((m) => (m.default as unknown) as string[]);

// ───────────────────────── estado ─────────────────────────

export interface I18nState {
  /** Preferencia guardada: 'auto' o un código */
  preference: string;
  /** Idioma efectivo en pantalla */
  language: string;
  /** Idioma detectado automáticamente */
  detected: string;
  /** true mientras se descarga/traduce un idioma */
  loading: boolean;
  /** 0..1 durante la traducción bajo demanda */
  progress: number;
  /** Último error (p. ej. sin internet para un idioma no incluido) */
  error: string | null;
}

let state: I18nState = {
  preference: 'auto',
  language: SOURCE_LANGUAGE,
  detected: SOURCE_LANGUAGE,
  loading: false,
  progress: 1,
  error: null,
};
const listeners = new Set<() => void>();
const emit = (patch: Partial<I18nState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};
export const getI18nState = () => state;
export const subscribeI18n = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

// ───────────────────────── diccionario activo ─────────────────────────

let dict = new Map<string, string>();
interface Pattern { re: RegExp; out: string }
let prefixIndex = new Map<string, Pattern[]>(); // primeras 3 letras del texto fijo inicial
let looseIndex: Pattern[] = []; // patrones que empiezan por un marcador
const memo = new Map<string, string | null>();
const MEMO_MAX = 4000;

const normalize = (s: string) => s.replace(/\s+/g, ' ').trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function buildIndex(entries: Dict) {
  const next = new Map<string, string>();
  const pIndex = new Map<string, Pattern[]>();
  const loose: Pattern[] = [];
  for (const [src, out] of Object.entries(entries)) {
    if (!out || out === src) continue;
    if (/\{\d+\}/.test(src)) {
      const parts = src.split(/(\{\d+\})/);
      const re = new RegExp(
        '^' + parts.map((p) => (/^\{\d+\}$/.test(p) ? `(?<p${p.slice(1, -1)}>.+?)` : escapeRe(p))).join('') + '$',
        's'
      );
      const pat = { re, out };
      const head = parts[0];
      if (head.length >= 3) {
        const k = head.slice(0, 3);
        if (!pIndex.has(k)) pIndex.set(k, []);
        pIndex.get(k)!.push(pat);
      } else {
        loose.push(pat);
      }
    } else {
      next.set(src, out);
    }
  }
  dict = next;
  prefixIndex = pIndex;
  looseIndex = loose;
  memo.clear();
}

/** Traduce un texto ya normalizado; null si no hay traducción. */
function lookup(text: string, depth = 0): string | null {
  const direct = dict.get(text);
  if (direct !== undefined) return direct;
  if (depth > 1 || text.length < 2) return null;
  if (memo.has(text)) return memo.get(text)!;
  let result: string | null = null;
  const candidates = [...(prefixIndex.get(text.slice(0, 3)) || []), ...looseIndex];
  for (const p of candidates) {
    const m = p.re.exec(text);
    if (!m) continue;
    const groups = m.groups || {};
    result = p.out.replace(/\{(\d+)\}/g, (_, n) => {
      const v = groups['p' + n] ?? '';
      return lookup(normalize(v), depth + 1) ?? v;
    });
    break;
  }
  if (memo.size > MEMO_MAX) memo.clear();
  memo.set(text, result);
  return result;
}

/** Traduce manteniendo los espacios de los extremos. */
function translateRaw(raw: string): string | null {
  if (!raw || !/\p{L}/u.test(raw)) return null;
  const core = normalize(raw);
  const t = lookup(core);
  if (t == null) return null;
  const lead = raw.match(/^\s*/)![0];
  const trail = raw.match(/\s*$/)![0];
  return lead + t + trail;
}

/** Traducción manual para código (alert, mensajes dinámicos…). */
export function t(text: string): string {
  if (state.language === SOURCE_LANGUAGE) return text;
  return translateRaw(text) ?? text;
}

// ───────────────────────── aplicación al DOM ─────────────────────────

interface Rec { src: string; out: string }
const textRecs = new WeakMap<Text, Rec>();
const attrRecs = new WeakMap<Element, Map<string, Rec>>();
let observer: MutationObserver | null = null;
let applying = false;

function isSkipped(el: Element | null, forAttr = false): boolean {
  if (forAttr && el && ATTR_ONLY_TAGS.has(el.tagName.toUpperCase()) && !el.closest('[translate="no"], .notranslate')) {
    el = el.parentElement;
  }
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName.toUpperCase())) return true;
    if (e.getAttribute('translate') === 'no' || e.classList.contains('notranslate')) return true;
    if ((e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

function processText(node: Text) {
  const current = node.nodeValue ?? '';
  const rec = textRecs.get(node);
  // Si el texto es el que pusimos nosotros, el original sigue siendo rec.src
  const src = rec && current === rec.out ? rec.src : current;
  const out = state.language === SOURCE_LANGUAGE ? src : translateRaw(src) ?? src;
  if (out !== current) node.nodeValue = out;
  if (out !== src) textRecs.set(node, { src, out });
  else if (rec) textRecs.delete(node);
}

function processAttr(el: Element, name: string) {
  const current = el.getAttribute(name);
  let recs = attrRecs.get(el);
  const rec = recs?.get(name);
  if (current == null) {
    recs?.delete(name);
    return;
  }
  const src = rec && current === rec.out ? rec.src : current;
  const out = state.language === SOURCE_LANGUAGE ? src : translateRaw(src) ?? src;
  if (out !== current) el.setAttribute(name, out);
  if (out !== src) {
    if (!recs) attrRecs.set(el, (recs = new Map()));
    recs.set(name, { src, out });
  } else {
    recs?.delete(name);
  }
}

function processElementAttrs(el: Element) {
  for (const a of ATTRS) if (el.hasAttribute(a)) processAttr(el, a);
}

function processTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!isSkipped((root as Text).parentElement)) processText(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  if (root.nodeType === Node.ELEMENT_NODE && isSkipped(root as Element)) {
    if (!isSkipped(root as Element, true)) processElementAttrs(root as Element);
    return;
  }
  if (root.nodeType === Node.ELEMENT_NODE) processElementAttrs(root as Element);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (n.nodeType === Node.ELEMENT_NODE) {
        const el = n as Element;
        if (ATTR_ONLY_TAGS.has(el.tagName.toUpperCase()) && el.getAttribute('translate') !== 'no') processElementAttrs(el);
        if (SKIP_TAGS.has(el.tagName.toUpperCase()) || el.getAttribute('translate') === 'no' || el.classList.contains('notranslate') || (el as HTMLElement).isContentEditable) {
          return NodeFilter.FILTER_REJECT;
        }
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n = walker.nextNode();
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) processText(n as Text);
    else processElementAttrs(n as Element);
    n = walker.nextNode();
  }
}

function onMutations(records: MutationRecord[]) {
  if (applying) return;
  applying = true;
  try {
    for (const r of records) {
      if (r.type === 'characterData') {
        const tn = r.target as Text;
        if (!isSkipped(tn.parentElement)) processText(tn);
      } else if (r.type === 'attributes') {
        const el = r.target as Element;
        if (r.attributeName && !isSkipped(el, true)) processAttr(el, r.attributeName);
      } else {
        r.addedNodes.forEach((n) => processTree(n));
      }
    }
  } finally {
    // Nuestras propias escrituras generan registros: los descartamos.
    observer?.takeRecords();
    applying = false;
  }
}

function retranslateAll() {
  if (!document.body) return;
  applying = true;
  try {
    processTree(document.body);
  } finally {
    observer?.takeRecords();
    applying = false;
  }
}

function startObserver() {
  if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
  observer = new MutationObserver(onMutations);
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });
}

// ───────────────────────── carga de diccionarios ─────────────────────────

async function loadBundled(code: string): Promise<Dict | null> {
  const key = Object.keys(bundledLoaders).find((k) => k.endsWith(`/${code}.json`));
  if (!key) return null;
  return bundledLoaders[key]();
}

function readCache(code: string): Dict | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + code);
    return raw ? (JSON.parse(raw) as Dict) : null;
  } catch {
    return null;
  }
}

function writeCache(code: string, d: Dict) {
  try {
    localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(d));
  } catch {
    // Almacenamiento lleno: se usa solo en memoria esta sesión.
  }
}

const KEEP = new Set<string>(KEEP_AS_IS as string[]);
const placeholders = (s: string) => (s.match(/\{\d+\}/g) || []).sort().join(',');

/**
 * Traduce el diccionario de la app a un idioma no incluido. Solo se envían los
 * textos propios de la interfaz, nunca datos del usuario.
 */
async function translateOnDemand(code: string, onProgress: (p: number, partial: Dict) => void): Promise<Dict> {
  const source = await sourceLoader();
  const out: Dict = readCache(code) || {};
  const missing = source.filter((s) => !(s in out));
  let done = source.length - missing.length;
  let i = 0;
  while (i < missing.length) {
    const batch: string[] = [];
    let chars = 0;
    while (i < missing.length && batch.length < 60 && chars + missing[i].length < 3500) {
      chars += missing[i].length;
      batch.push(missing[i++]);
    }
    if (!batch.length) batch.push(missing[i++]);
    const body = new URLSearchParams();
    batch.forEach((s) => body.append('q', s));
    const res = await fetch(
      `https://translate.googleapis.com/translate_a/t?client=gtx&sl=${SOURCE_LANGUAGE}&tl=${encodeURIComponent(code)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const arr: unknown[] = Array.isArray(data) ? data : [data];
    batch.forEach((src, k) => {
      const v = arr[k];
      const txt = (Array.isArray(v) ? v[0] : v) as unknown;
      out[src] = typeof txt === 'string' && placeholders(txt) === placeholders(src) ? txt.trim() : null;
      if (KEEP.has(src)) out[src] = src; // nombres propios (Audiomorphic, StarSeed…)
    });
    done += batch.length;
    writeCache(code, out);
    onProgress(done / source.length, out);
  }
  return out;
}

let loadToken = 0;

async function applyLanguage(code: string) {
  const token = ++loadToken;
  if (typeof document !== 'undefined') document.documentElement.lang = code;

  if (code === SOURCE_LANGUAGE) {
    buildIndex({});
    emit({ language: code, loading: false, progress: 1, error: null });
    retranslateAll();
    return;
  }

  emit({ loading: true, progress: 0, error: null });
  try {
    let d: Dict | null = BUNDLED_LANGUAGES.includes(code) ? await loadBundled(code) : null;
    if (!d) {
      const cached = readCache(code);
      if (cached) {
        // Mostrar lo que ya hay mientras se completa lo que falte
        buildIndex(cached);
        emit({ language: code });
        retranslateAll();
      }
      d = await translateOnDemand(code, (p, partial) => {
        if (token !== loadToken) return;
        buildIndex(partial);
        emit({ language: code, progress: p });
        retranslateAll();
      });
    }
    if (token !== loadToken) return;
    buildIndex(d);
    emit({ language: code, loading: false, progress: 1 });
    retranslateAll();
  } catch (err) {
    if (token !== loadToken) return;
    const partial = readCache(code);
    if (partial && Object.keys(partial).length) {
      buildIndex(partial);
      emit({ language: code, loading: false, error: 'offline-partial' });
    } else {
      buildIndex({});
      emit({ language: SOURCE_LANGUAGE, loading: false, error: 'offline' });
      document.documentElement.lang = SOURCE_LANGUAGE;
    }
    retranslateAll();
    console.warn('[i18n] No se pudo cargar el idioma', code, err);
  }
}

function readPreference(): string {
  try {
    return localStorage.getItem(PREF_KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

/** Elige idioma: 'auto' (según el dispositivo) o un código de idioma. */
export function setLanguagePreference(pref: string) {
  const valid = pref === 'auto' || !!getLanguage(pref);
  const p = valid ? pref : 'auto';
  try {
    localStorage.setItem(PREF_KEY, p);
  } catch {
    // sin almacenamiento: se aplica solo en esta sesión
  }
  const detected = detectLanguage();
  emit({ preference: p, detected });
  void applyLanguage(p === 'auto' ? detected : getLanguage(p)!.code);
}

let initialized = false;

/** Arranca el traductor. Llamar una vez al iniciar la app. */
export function initI18n() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const start = () => {
    startObserver();
    setLanguagePreference(readPreference());
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });

  // Si el usuario cambia el idioma del sistema y está en automático
  window.addEventListener('languagechange', () => {
    if (state.preference === 'auto') setLanguagePreference('auto');
  });

  // Mensajes emergentes del sistema (alert / confirm / prompt)
  const w = window as Window & { __amI18nPatched?: boolean };
  if (!w.__amI18nPatched) {
    w.__amI18nPatched = true;
    const { alert, confirm, prompt } = window;
    window.alert = (msg?: unknown) => alert.call(window, typeof msg === 'string' ? t(msg) : msg);
    window.confirm = (msg?: string) => confirm.call(window, typeof msg === 'string' ? t(msg) : msg);
    window.prompt = (msg?: string, def?: string) => prompt.call(window, typeof msg === 'string' ? t(msg) : msg, def);
  }
}
