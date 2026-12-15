import fs from 'node:fs';
import { validarTudo, formatar, listaDeCategorias } from './lib/validacao.mjs';

const raiz = new URL('../', import.meta.url);
const dist = new URL('dist/', raiz);
const ler = (nome) => JSON.parse(fs.readFileSync(new URL(`src/data/${nome}.json`, raiz), 'utf8'));

const dados = { loja: ler('loja'), categorias: ler('categorias'), produtos: ler('produtos') };
const erros = validarTudo(dados);
if (erros.length) {
  console.error(`✖ build cancelado: ${erros.length} erro(s) em src/data/:\n  - ${erros.map(formatar).join('\n  - ')}`);
  process.exit(1);
}
const publicados = dados.produtos.filter((p) => p.publicado !== false);

fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(new URL('public/', raiz), dist, { recursive: true });
fs.mkdirSync(new URL('data/', dist), { recursive: true });
const escrever = (nome, valor) => fs.writeFileSync(new URL(`data/${nome}.json`, dist), JSON.stringify(valor));
escrever('loja', dados.loja);
escrever('categorias', listaDeCategorias(dados.categorias));
escrever('produtos', publicados);

console.log(`✔ build em dist/ (publique só esta pasta): ${publicados.length} produto(s) publicado(s), ${dados.produtos.length - publicados.length} oculto(s) fora do site.`);
