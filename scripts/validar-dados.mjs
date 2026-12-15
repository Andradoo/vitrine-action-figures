import fs from 'node:fs';
import { validarTudo, formatar, listaDeCategorias } from './lib/validacao.mjs';

const PASTA = new URL('../src/data/', import.meta.url);
const dados = {};
const falhas = [];
for (const nome of ['loja', 'categorias', 'produtos']) {
  try {
    dados[nome] = JSON.parse(fs.readFileSync(new URL(`${nome}.json`, PASTA), 'utf8'));
  } catch (e) {
    falhas.push(`src/data/${nome}.json: não foi possível ler (${e.message})`);
  }
}
if (falhas.length) {
  console.error(`✖ ${falhas.join('\n✖ ')}`);
  process.exit(1);
}

const erros = validarTudo(dados);
if (erros.length) {
  console.error(`✖ ${erros.length} erro(s) em src/data/:\n  - ${erros.map(formatar).join('\n  - ')}`);
  process.exit(1);
}
console.log(`✔ dados válidos: loja "${dados.loja.nome}", ${listaDeCategorias(dados.categorias).length} categoria(s), ${dados.produtos.length} produto(s).`);
