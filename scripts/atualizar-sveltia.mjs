import fs from 'node:fs';
import crypto from 'node:crypto';

const RAIZ = new URL('../', import.meta.url);
const INDEX = new URL('public/admin/index.html', RAIZ);
const CONFIG = new URL('public/admin/config.yml', RAIZ);
const TAG = /https:\/\/cdn\.jsdelivr\.net\/npm\/@sveltia\/cms@(\d+\.\d+\.\d+)\/dist\/sveltia-cms\.js" integrity="sha384-[A-Za-z0-9+/=]+"/;

const args = process.argv.slice(2);
const aceitaMajor = args.includes('--major');
const pedida = args.find((a) => /^\d+\.\d+\.\d+$/.test(a));

const html = fs.readFileSync(INDEX, 'utf8');
const atual = html.match(TAG)?.[1];
if (!atual) { console.error('✖ não achei a tag do Sveltia (com integrity) em public/admin/index.html'); process.exit(1); }

let versao = pedida;
if (!versao) {
  const r = await fetch('https://registry.npmjs.org/@sveltia/cms/latest');
  if (!r.ok) { console.error(`✖ registro do npm respondeu ${r.status}`); process.exit(1); }
  versao = (await r.json()).version;
}
if (!/^\d+\.\d+\.\d+$/.test(versao)) { console.error(`✖ versão inesperada: ${versao}`); process.exit(1); }
if (versao.split('.')[0] !== atual.split('.')[0] && !aceitaMajor) {
  console.error(`✖ ${atual} → ${versao} troca de major (pode quebrar o config.yml). Leia as notas de versão e rode com --major.`);
  process.exit(1);
}
if (versao === atual) { console.log(`✔ já está na ${atual}.`); process.exit(0); }

const url = `https://cdn.jsdelivr.net/npm/@sveltia/cms@${versao}/dist/sveltia-cms.js`;
const r = await fetch(url);
if (!r.ok) { console.error(`✖ ${url} respondeu ${r.status}`); process.exit(1); }
const conteudo = Buffer.from(await r.arrayBuffer());
const sri = 'sha384-' + crypto.createHash('sha384').update(conteudo).digest('base64');

fs.writeFileSync(INDEX, html.replace(TAG, `${url}" integrity="${sri}"`));
const config = fs.readFileSync(CONFIG, 'utf8');
fs.writeFileSync(CONFIG, config.replace(/@sveltia\/cms@\d+\.\d+\.\d+\/schema/, `@sveltia/cms@${versao}/schema`));
console.log(`✔ Sveltia ${atual} → ${versao} (${(conteudo.length / 1024 / 1024).toFixed(1)} MB, ${sri})`);
console.log('  Abra o painel (npm run dev → http://127.0.0.1:4321/admin/), confira e faça o commit.');
