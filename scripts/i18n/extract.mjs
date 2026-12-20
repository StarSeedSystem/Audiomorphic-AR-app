#!/usr/bin/env node
/**
 * Audiomorphic i18n — extractor de textos.
 *
 * Recorre el código fuente (App.tsx, components/, contexts/, hooks/, lib/, utils/)
 * con el compilador de TypeScript y reúne todos los textos visibles en español:
 *   - texto JSX entre etiquetas
 *   - atributos visibles (title, placeholder, aria-label, alt, label…)
 *   - cadenas y plantillas `${}` que parecen lenguaje natural
 *
 * Las plantillas se guardan con marcadores {0}, {1}… para que el traductor en
 * tiempo real pueda reconocer textos dinámicos ("3 neurona(s) en línea").
 *
 * Salida: i18n/source.es.json (lista ordenada, sin duplicados).
 * Uso: node scripts/i18n/extract.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const SCAN = ['App.tsx', 'components', 'contexts', 'hooks', 'lib', 'utils'];
const OUT = path.join(ROOT, 'i18n', 'source.es.json');

const SKIP_ATTRS = new Set([
  'className', 'class', 'style', 'href', 'src', 'id', 'key', 'type', 'name', 'role', 'value',
  'defaultValue', 'htmlFor', 'target', 'rel', 'viewBox', 'd', 'fill', 'stroke', 'xmlns',
  'transform', 'points', 'gradientUnits', 'strokeLinecap', 'strokeLinejoin', 'mode', 'size',
  'variant', 'accept', 'autoComplete', 'inputMode', 'pattern', 'data-testid', 'allow', 'sandbox',
]);
const SKIP_CALLS = new Set([
  'require', 'import', 'getItem', 'setItem', 'removeItem', 'querySelector', 'querySelectorAll',
  'getElementById', 'addEventListener', 'removeEventListener', 'createElement', 'fetch',
  'setAttribute', 'getAttribute', 'classList', 'add', 'remove', 'toggle', 'contains',
  'startsWith', 'endsWith', 'includes', 'split', 'replace', 'replaceAll', 'match', 'test',
  'indexOf', 'padStart', 'padEnd', 'join', 'from', 'collection', 'doc', 'where', 'orderBy',
  'channel', 'on', 'emit', 'send', 'invoke', 'postMessage', 'warn', 'log', 'error', 'debug', 'info',
  'getContext', 'toFixed', 'toLocaleString', 'Error', 'RegExp', 'URL', 'useState',
]);

const files = [];
function walk(p) {
  const abs = path.join(ROOT, p);
  if (!fs.existsSync(abs)) return;
  const st = fs.statSync(abs);
  if (st.isDirectory()) {
    for (const f of fs.readdirSync(abs)) walk(path.join(p, f));
  } else if (/\.(tsx?|jsx?)$/.test(p) && !/\.d\.ts$/.test(p) && !/\.test\./.test(p)) {
    files.push(abs);
  }
}
SCAN.forEach(walk);

const found = new Map(); // text -> count

const norm = (s) => s.replace(/\s+/g, ' ').trim();

function looksNatural(s) {
  if (!s || s.length < 2 || s.length > 1500) return false;
  if (!/\p{L}/u.test(s)) return false;
  if (/^(https?:|mailto:|data:|blob:|\/|\.\/|#|rgba?\(|hsla?\(|var\(|calc\(|url\()/i.test(s)) return false;
  if (/^[a-z0-9_.\-/:]+$/.test(s)) return false; // identificadores, rutas, claves
  if (/^[A-Z0-9_]+$/.test(s)) return false; // CONSTANTES
  if (/^[a-z]+[A-Z][A-Za-z0-9]*$/.test(s)) return false; // camelCase
  if (/\b(px|py|mx|my|text|bg|border|rounded|flex|grid|w|h|gap|shadow|from|to|via)-[a-z0-9[]/.test(s) && !/[áéíóúñ¿¡]/i.test(s)) return false; // tailwind
  if (/[{};]\s*$/.test(s) && /:\s*[^ ]+;/.test(s)) return false; // css
  if (/^\s*<|\/>\s*$/.test(s)) return false;
  if (/^[\w-]+\.(png|jpg|svg|mp3|wav|json|js|ts|css|html|apk|dmg|zip)$/i.test(s)) return false;
  // Debe tener aspecto de lenguaje humano: un espacio, una mayúscula inicial o un acento.
  if (!/\s/.test(s) && !/^[A-ZÁÉÍÓÚÑ¿¡]/.test(s) && !/[áéíóúñ]/i.test(s)) return false;
  return true;
}

function add(text) {
  const t = norm(text);
  if (!looksNatural(t)) return;
  found.set(t, (found.get(t) || 0) + 1);
}

function templateToPattern(node) {
  // `Hola ${x}, tienes ${n} mensajes` -> "Hola {0}, tienes {1} mensajes"
  let out = node.head.text;
  node.templateSpans.forEach((span, i) => {
    out += `{${i}}` + span.literal.text;
  });
  return out;
}

function calleeName(call) {
  const e = call.expression;
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  return '';
}

function shouldSkipLiteral(node) {
  let p = node.parent;
  // import/export
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isExternalModuleReference(p)) return true;
  // comparaciones `x === 'foo'`
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(p.operatorToken.kind)) return true;
  // case 'x':
  if (ts.isCaseClause(p)) return true;
  // tipos literales
  if (ts.isLiteralTypeNode(p)) return true;
  // claves de objetos / acceso por índice
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isElementAccessExpression(p)) return true;
  // llamadas técnicas
  for (let q = p, depth = 0; q && depth < 3; q = q.parent, depth++) {
    if (ts.isCallExpression(q) || ts.isNewExpression(q)) {
      const n = ts.isCallExpression(q) ? calleeName(q) : (ts.isIdentifier(q.expression) ? q.expression.text : '');
      if (SKIP_CALLS.has(n) || /^console$/.test(n)) return true;
      if (ts.isCallExpression(q) && ts.isPropertyAccessExpression(q.expression) && ts.isIdentifier(q.expression.expression) && q.expression.expression.text === 'console') return true;
      break;
    }
  }
  // atributos JSX no visibles
  for (let q = p; q; q = q.parent) {
    if (ts.isJsxAttribute(q)) {
      const name = q.name.getText();
      if (SKIP_ATTRS.has(name) || /^on[A-Z]/.test(name) || /className$/i.test(name)) return true;
      break;
    }
    if (ts.isJsxElement(q) || ts.isJsxSelfClosingElement(q) || ts.isBlock(q) || ts.isSourceFile(q)) break;
  }
  return false;
}

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, kind);
  const visit = (node) => {
    if (ts.isJsxText(node)) {
      add(node.text);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!shouldSkipLiteral(node)) add(node.text);
    } else if (ts.isTemplateExpression(node)) {
      if (!shouldSkipLiteral(node)) {
        const pat = templateToPattern(node);
        // Solo si queda texto humano además de los marcadores
        if (/\p{L}{2,}/u.test(pat.replace(/\{\d+\}/g, ''))) add(pat);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const list = [...found.keys()].sort((a, b) => a.localeCompare(b, 'es'));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} textos extraídos de ${files.length} archivos -> ${path.relative(ROOT, OUT)}`);
