import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { validarUrlMarketplace } = createRequire(import.meta.url)(path.join(RAIZ, 'public/assets/js/validar-url.js'));
const PASTAS = ['public', 'src'];
const EXTERNO = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

const problemas = [];
let checados = 0;
const linhaDe = (texto, indice) => texto.slice(0, indice).split('\n').length;
function checar(arquivo, linha, link) {
  checados++;
  const r = validarUrlMarketplace(link);
  if (!r.ok) problemas.push(`${arquivo}:${linha}  ${link}  →  ${r.motivo}`);
}

function arquivos(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? arquivos(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}

for (const arq of PASTAS.flatMap((p) => arquivos(path.join(RAIZ, p)))) {
  const rel = path.relative(RAIZ, arq).replace(/\\/g, '/');
  const texto = fs.readFileSync(arq, 'utf8');
  if (arq.endsWith('.html')) {
    for (const m of texto.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']*)["']/gi)) {
      const href = m[1].trim();
      if (EXTERNO.test(href)) checar(rel, linhaDe(texto, m.index), href);
    }
    for (const m of texto.matchAll(/<input\b[^>]*data-validar="marketplace"[^>]*>/gi)) {
      const v = m[0].match(/\bvalue\s*=\s*["']([^"']*)["']/i);
      if (v && v[1].trim()) checar(rel, linhaDe(texto, m.index), v[1]);
    }
  } else if (arq.endsWith('.json')) {
    const visitar = (no, caminho) => {
      if (Array.isArray(no)) no.forEach((v, i) => visitar(v, `${caminho}[${i}]`));
      else if (no && typeof no === 'object') {
        for (const [k, v] of Object.entries(no)) {
          if (/^(link|url|href)|(link|url|href)$/i.test(k) && typeof v === 'string' && v.trim()) checar(rel, caminho + '.' + k, v);
          else visitar(v, caminho + '.' + k);
        }
      }
    };
    visitar(JSON.parse(texto), '$');
  }
}

if (problemas.length) {
  console.error(`✖ ${problemas.length} link(s) fora da allowlist:\n  ` + problemas.join('\n  '));
  process.exit(1);
}
console.log(`✔ ${checados} link(s) externo(s) verificado(s), todos na allowlist.`);
