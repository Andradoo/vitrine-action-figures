import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarTudo, formatar, listaDeCategorias } from './lib/validacao.mjs';

const RAIZ = path.resolve(process.env.DEV_RAIZ || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const PUBLICO = path.join(RAIZ, 'public');
const DADOS = path.join(RAIZ, 'src', 'data');
const ENDERECO = '127.0.0.1';
const PORTA_PEDIDA = Number(process.env.PORTA ?? 4321);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.yml': 'text/yaml; charset=utf-8', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.ico': 'image/x-icon',
};

function lerRegras() {
  const regras = [];
  let atual = null;
  for (const linha of fs.readFileSync(path.join(PUBLICO, '_headers'), 'utf8').split(/\r?\n/)) {
    if (!linha.trim() || linha.trim().startsWith('#')) continue;
    if (!/^\s/.test(linha)) { atual = { padrao: linha.trim(), itens: [] }; regras.push(atual); continue; }
    const t = linha.trim();
    if (t.startsWith('! ')) { atual.itens.push({ remover: t.slice(2).trim() }); continue; }
    const i = t.indexOf(':');
    atual.itens.push({ nome: t.slice(0, i).trim(), valor: t.slice(i + 1).trim() });
  }
  return regras;
}
const casa = (padrao, caminho) => (padrao.endsWith('*') ? caminho.startsWith(padrao.slice(0, -1)) : padrao === caminho);

function cabecalhosPara(caminho) {
  const cab = new Map();
  for (const r of lerRegras()) {
    if (!casa(r.padrao, caminho)) continue;
    for (const it of r.itens) {
      if (it.remover) { cab.delete(it.remover.toLowerCase()); continue; }
      const k = it.nome.toLowerCase();
      cab.set(k, cab.has(k) ? [it.nome, cab.get(k)[1] + ', ' + it.valor] : [it.nome, it.valor]);
    }
  }
  cab.delete('strict-transport-security');
  return { ...Object.fromEntries([...cab.values()]), 'Cache-Control': 'no-store' };
}

function lerDados(nome) {
  return JSON.parse(fs.readFileSync(path.join(DADOS, `${nome}.json`), 'utf8'));
}

function dadoPublicado(nome) {
  const valor = lerDados(nome);
  if (nome === 'categorias') return listaDeCategorias(valor) ?? [];
  if (nome === 'produtos') return Array.isArray(valor) ? valor.filter((p) => !p || p.publicado !== false) : valor;
  return valor;
}

function problemas() {
  try {
    return validarTudo({ loja: lerDados('loja'), categorias: lerDados('categorias'), produtos: lerDados('produtos') }).map(formatar);
  } catch (e) {
    return [`não foi possível ler src/data/: ${e.message}`];
  }
}

function arquivoEstatico(caminho) {
  let resto = caminho.endsWith('/') ? caminho + 'index.html' : caminho;
  resto = resto.slice(1);
  if (/[\\:\0]/.test(resto)) return null;
  const partes = resto.split('/');
  if (partes.some((p) => p === '..' || p.startsWith('.'))) return null;
  let alvo = path.resolve(PUBLICO, ...partes.filter(Boolean));
  if (!alvo.startsWith(PUBLICO + path.sep)) return null;
  if (!path.extname(alvo) && !caminho.endsWith('/')) alvo += '.html';
  if (!TIPOS[path.extname(alvo).toLowerCase()]) return null;
  try { return fs.statSync(alvo).isFile() ? alvo : null; } catch { return null; }
}

function texto(res, status, msg, cab) {
  res.writeHead(status, { ...cab, 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(msg);
}

function tratar(req, res, porta) {
  req.resume();
  const host = req.headers.host;
  if (host !== `${ENDERECO}:${porta}` && host !== `localhost:${porta}`) return texto(res, 403, 'Host não permitido.', {});

  let caminho;
  try { caminho = decodeURIComponent(new URL(req.url, `http://${host}`).pathname); } catch { return texto(res, 400, 'Caminho inválido.', {}); }
  const cab = cabecalhosPara(caminho);
  if (req.method !== 'GET' && req.method !== 'HEAD') return texto(res, 405, 'Método não permitido.', { ...cab, Allow: 'GET, HEAD', Connection: 'close' });

  const dado = caminho.match(/^\/data\/(loja|categorias|produtos)\.json$/);
  if (dado) {
    let corpo;
    try { corpo = JSON.stringify(dadoPublicado(dado[1])); } catch (e) { return texto(res, 500, `src/data/${dado[1]}.json inválido: ${e.message}`, cab); }
    res.writeHead(200, { ...cab, 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(req.method === 'HEAD' ? undefined : corpo);
  }

  if (caminho === '/admin') {
    res.writeHead(301, { ...cab, Location: '/admin/' });
    return res.end();
  }

  const arq = arquivoEstatico(caminho);
  if (!arq) return texto(res, 404, 'Não encontrado.', cab);
  res.writeHead(200, { ...cab, 'Content-Type': TIPOS[path.extname(arq).toLowerCase()] });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(arq).pipe(res);
}

const servidor = http.createServer((req, res) => {
  try { tratar(req, res, servidor.address().port); } catch (e) {
    console.error('✖ erro na prévia:', e.message);
    if (!res.headersSent) texto(res, 500, 'Erro interno da prévia.', {});
    else res.destroy();
  }
});
servidor.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `✖ A porta ${PORTA_PEDIDA} está em uso. Rode com outra: PORTA=5000 npm run dev` : `✖ ${e.message}`);
  process.exit(1);
});
servidor.listen(PORTA_PEDIDA, ENDERECO, () => {
  const { address, port } = servidor.address();
  console.log(`Site:   http://${address}:${port}/`);
  console.log(`Painel: http://${address}:${port}/admin/  (Sveltia → "Work with Local Repository" → escolha a pasta do projeto)`);
  console.log('Só neste computador. Ctrl+C para sair.');
  const p = problemas();
  if (p.length) console.log(`\n⚠ ${p.length} problema(s) impedem o build (a prévia mostra assim mesmo):\n  - ${p.join('\n  - ')}`);
});
