import { createRequire } from 'node:module';

const allowlist = createRequire(import.meta.url)('../../public/assets/js/validar-url.js');
const HOSTS_PERMITIDOS = new Set(allowlist.HOSTS_PERMITIDOS);

// Short links (mercadolivre.com/sec, s.shopee.com.br, shp.ee) are rejected: their real target can't be checked at build time.
const LINK_CRU = allowlist.LINK_CRU;

export const ICONES = ['grade', 'espada', 'controle', 'filme', 'balao', 'estrela'];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const IMAGEM = /^\/img\/produtos\/[a-z0-9][a-z0-9._~-]*\.(?:webp|jpe?g|png)$/;
const WHATSAPP_NUMERO = /^[1-9][0-9]{7,14}$/;
const INSTAGRAM = /^@?[A-Za-z0-9._]{1,30}$/;
const EMAIL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

// Invisible and bidi control characters (e.g. U+202E) are rejected: they make lookalike store/account names possible.
const FAIXAS_INVISIVEIS = [
  [0x00, 0x08], [0x0b, 0x1f], [0x7f, 0x9f],
  [0xad], [0x34f], [0x61c], [0x115f, 0x1160], [0x17b4, 0x17b5], [0x180b, 0x180f], [0x3164], [0xffa0],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x206f], [0xfeff], [0xfff0, 0xfffb],
];
const temInvisivel = (t) => [...t].some((ch) => {
  const c = ch.codePointAt(0);
  return FAIXAS_INVISIVEIS.some(([a, b = a]) => c >= a && c <= b);
});

const CAMPOS_LOJA = ['nome', 'descricao', 'sobre', 'contaMercadoLivre', 'linkMercadoLivre', 'linkShopee',
  'contato', 'cidade', 'aviso'];
const CAMPOS_CONTATO = ['whatsapp', 'email', 'instagram'];
const CONTATO_MOVIDO = { whatsapp: 'contato.whatsapp', email: 'contato.email', instagram: 'contato.instagram' };
const CAMPOS_CATEGORIA = ['slug', 'nome', 'icone', 'ordem', 'visivel'];
const CAMPOS_PRODUTO = ['id', 'nome', 'descricao', 'preco', 'categoria', 'imagem', 'link',
  'destaque', 'personalizado', 'publicado', 'ordem'];

export const NOME_PRODUTO_MAX = 120;

const ehObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const vazio = (v) => v === undefined || v === null || v === '';
const tamanho = (t) => [...t].length;

function coletor(erros, arquivo, indice, local) {
  return (campo, mensagem) => erros.push({ arquivo, indice, local, campo, mensagem });
}

function camposConhecidos(erro, obj, permitidos) {
  for (const k of Object.keys(obj)) if (!permitidos.includes(k)) erro(k, 'é um campo desconhecido (o site não usa)');
}

function texto(erro, campo, valor, { obrigatorio = false, max, multilinha = false } = {}) {
  if (vazio(valor)) { if (obrigatorio) erro(campo, 'é obrigatório'); return; }
  if (typeof valor !== 'string') { erro(campo, 'precisa ser texto'); return; }
  if (obrigatorio && !valor.trim()) { erro(campo, 'não pode ficar em branco'); return; }
  if (tamanho(valor) > max) erro(campo, `tem ${tamanho(valor)} caracteres (máximo ${max})`);
  if (temInvisivel(valor)) erro(campo, 'tem caractere invisível ou de controle (ex.: inversão de texto, espaço de largura zero)');
  if (!multilinha && /[\t\n]/.test(valor)) erro(campo, 'não pode ter quebra de linha nem tabulação');
}

function padrao(erro, campo, valor, regex, explicacao, { obrigatorio = false } = {}) {
  if (vazio(valor)) { if (obrigatorio) erro(campo, 'é obrigatório'); return; }
  if (typeof valor !== 'string') { erro(campo, 'precisa ser texto'); return; }
  if (!regex.test(valor)) erro(campo, explicacao);
}

function inteiro(erro, campo, valor, { obrigatorio = false, min = 0, max }) {
  if (vazio(valor)) { if (obrigatorio) erro(campo, 'é obrigatório'); return; }
  if (!Number.isInteger(valor) || valor < min || valor > max) erro(campo, `precisa ser um número inteiro de ${min} a ${max}`);
}

function booleano(erro, campo, valor, { obrigatorio = false } = {}) {
  if (valor === undefined || valor === null) { if (obrigatorio) erro(campo, 'é obrigatório'); return; }
  if (typeof valor !== 'boolean') erro(campo, 'precisa ser true ou false');
}

function link(erro, campo, valor, { obrigatorio = false, marketplace } = {}) {
  if (vazio(valor)) { if (obrigatorio) erro(campo, 'ausente'); return; }
  if (typeof valor !== 'string') { erro(campo, 'precisa ser texto'); return; }
  let url = null;
  try { url = new URL(valor); } catch { erro(campo, 'não é uma URL válida'); }
  if (url) {
    if (url.protocol !== 'https:') erro(campo, `precisa ser https (veio ${url.protocol})`);
    if (url.username || url.password) erro(campo, 'não pode ter usuário ou senha');
    if (!HOSTS_PERMITIDOS.has(url.hostname)) erro(campo, `host "${url.hostname}" fora da allowlist`);
  }
  if (!LINK_CRU.test(valor)) {
    erro(campo, 'o texto não começa exatamente com https://(www.|produto.)mercadolivre.com.br/ ou https://(www.)shopee.com.br/');
  } else if (marketplace) {
    const r = allowlist.validarUrlMarketplace(valor);
    if (r.ok && r.marketplace !== marketplace) erro(campo, `precisa ser um link do ${marketplace} (veio ${r.marketplace})`);
  }
}

export function validarLoja(loja) {
  const erros = [];
  const erro = coletor(erros, 'loja', null, 'loja.json');
  if (!ehObjeto(loja)) { erro(null, 'precisa ser um objeto com os dados da loja'); return erros; }
  for (const k of Object.keys(loja)) {
    if (Object.hasOwn(CONTATO_MOVIDO, k)) erro(k, `mudou de lugar: agora é "${CONTATO_MOVIDO[k]}" (no painel: Loja → Contato)`);
    else if (!CAMPOS_LOJA.includes(k)) erro(k, 'é um campo desconhecido (o site não usa)');
  }
  texto(erro, 'nome', loja.nome, { obrigatorio: true, max: 60 });
  texto(erro, 'descricao', loja.descricao, { max: 200, multilinha: true });
  texto(erro, 'sobre', loja.sobre, { max: 3000, multilinha: true });
  texto(erro, 'contaMercadoLivre', loja.contaMercadoLivre, { max: 60 });
  link(erro, 'linkMercadoLivre', loja.linkMercadoLivre, { marketplace: 'Mercado Livre' });
  link(erro, 'linkShopee', loja.linkShopee, { marketplace: 'Shopee' });
  if (!vazio(loja.contato)) {
    if (!ehObjeto(loja.contato)) erro('contato', 'precisa ser um objeto (ex.: { "whatsapp": "5511912345678" })');
    else {
      const c = loja.contato;
      const erroContato = (campo, mensagem) => erro('contato.' + campo, mensagem);
      camposConhecidos(erroContato, c, CAMPOS_CONTATO);
      padrao(erroContato, 'whatsapp', c.whatsapp, WHATSAPP_NUMERO,
        'use só números, com DDI e DDD, sem + nem espaços (ex.: 5511912345678)');
      texto(erroContato, 'email', c.email, { max: 120 });
      if (typeof c.email === 'string' && c.email && !EMAIL.test(c.email)) {
        erroContato('email', 'não parece um e-mail válido (só letras, números, ".", "_", "+", "-" antes do @)');
      }
      padrao(erroContato, 'instagram', c.instagram, INSTAGRAM, 'use só o nome de usuário (ex.: @sualoja), sem link');
    }
  }
  texto(erro, 'cidade', loja.cidade, { max: 60 });
  texto(erro, 'aviso', loja.aviso, { max: 400, multilinha: true });
  return erros;
}

export function listaDeCategorias(arquivo) {
  return ehObjeto(arquivo) && Array.isArray(arquivo.categorias) ? arquivo.categorias : null;
}

export function validarCategorias(arquivo) {
  const erros = [];
  const categorias = listaDeCategorias(arquivo);
  if (!categorias) {
    erros.push({ arquivo: 'categorias', indice: null, local: 'categorias.json', campo: null, mensagem: 'precisa ser { "categorias": [ ... ] }' });
    return erros;
  }
  for (const k of Object.keys(arquivo)) {
    if (k !== 'categorias') erros.push({ arquivo: 'categorias', indice: null, local: 'categorias.json', campo: k, mensagem: 'é um campo desconhecido (o site não usa)' });
  }
  if (categorias.length > 100) erros.push({ arquivo: 'categorias', indice: null, local: 'categorias.json', campo: null, mensagem: 'no máximo 100 categorias' });
  const slugs = new Map();
  const nomes = new Map();
  categorias.forEach((c, i) => {
    const local = `categoria [${i}]` + (c && typeof c.slug === 'string' ? ` (slug "${c.slug}")` : '');
    const erro = coletor(erros, 'categorias', i, local);
    if (!ehObjeto(c)) { erro(null, 'não é um objeto'); return; }
    camposConhecidos(erro, c, CAMPOS_CATEGORIA);
    padrao(erro, 'slug', c.slug, SLUG, 'só letras minúsculas sem acento, números e hífen (ex.: dragon-ball)', { obrigatorio: true });
    if (typeof c.slug === 'string' && c.slug.length > 40) erro('slug', 'máximo 40 caracteres');
    if (typeof c.slug === 'string') {
      if (slugs.has(c.slug)) erro('slug', `repetido (igual ao da categoria [${slugs.get(c.slug)}])`);
      else slugs.set(c.slug, i);
    }
    texto(erro, 'nome', c.nome, { obrigatorio: true, max: 40 });
    if (typeof c.nome === 'string' && c.nome.trim()) {
      const chave = c.nome.normalize('NFKC').trim().toLocaleLowerCase('pt-BR');
      if (nomes.has(chave)) erro('nome', `repetido (igual ao da categoria [${nomes.get(chave)}])`);
      else nomes.set(chave, i);
    }
    if (!ICONES.includes(c.icone)) erro('icone', `precisa ser um destes: ${ICONES.join(', ')}`);
    inteiro(erro, 'ordem', c.ordem, { obrigatorio: true, max: 9999 });
    booleano(erro, 'visivel', c.visivel, { obrigatorio: true });
  });
  return erros;
}

export function validarProdutos(produtos, slugsCategorias = null) {
  const erros = [];
  if (!Array.isArray(produtos)) {
    erros.push({ arquivo: 'produtos', indice: null, local: 'produtos.json', campo: null, mensagem: 'precisa ser uma lista (array) de produtos' });
    return erros;
  }
  const ids = new Map();
  let personalizado = null;
  produtos.forEach((p, i) => {
    const local = `produto [${i}]` + (p && typeof p.id === 'string' ? ` (id "${p.id}")` : '');
    const erro = coletor(erros, 'produtos', i, local);
    if (!ehObjeto(p)) { erro(null, 'não é um objeto'); return; }
    camposConhecidos(erro, p, CAMPOS_PRODUTO);

    padrao(erro, 'id', p.id, SLUG, 'só letras minúsculas sem acento, números e hífen (ex.: goku-ssj)', { obrigatorio: true });
    if (typeof p.id === 'string' && p.id.length > 60) erro('id', 'máximo 60 caracteres');
    if (typeof p.id === 'string') {
      if (ids.has(p.id)) erro('id', `repetido (igual ao do produto [${ids.get(p.id)}])`);
      else ids.set(p.id, i);
    }

    if (typeof p.nome !== 'string') erro('nome', 'ausente ou não é texto');
    else texto(erro, 'nome', p.nome, { obrigatorio: true, max: NOME_PRODUTO_MAX });
    texto(erro, 'descricao', p.descricao, { max: 500, multilinha: true });

    if (p.preco !== undefined && p.preco !== null) {
      if (typeof p.preco !== 'number' || !Number.isFinite(p.preco) || p.preco < 0 || p.preco > 1_000_000) erro('preco', 'precisa ser um número de 0 a 1.000.000');
      else if (Math.round(p.preco * 100) / 100 !== p.preco) erro('preco', 'no máximo 2 casas decimais');
    }

    if (!vazio(p.categoria)) {
      if (typeof p.categoria !== 'string') erro('categoria', 'precisa ser o slug de uma categoria');
      else if (slugsCategorias && !slugsCategorias.has(p.categoria)) erro('categoria', `"${p.categoria}" não existe em categorias.json`);
    }

    if (typeof p.imagem !== 'string' || !IMAGEM.test(p.imagem)) {
      erro('imagem', `precisa ser /img/produtos/nome-do-arquivo.(webp|jpg|jpeg|png), recebido ${JSON.stringify(p.imagem)}`);
    }
    link(erro, 'link', p.link, { obrigatorio: true });
    booleano(erro, 'destaque', p.destaque);
    booleano(erro, 'personalizado', p.personalizado);
    if (p.personalizado === true) {
      if (personalizado === null) personalizado = i;
      else erro('personalizado', `só um produto pode ser o sugerido na busca sem resultado (já marcado no produto [${personalizado}])`);
    }
    booleano(erro, 'publicado', p.publicado);
    inteiro(erro, 'ordem', p.ordem, { max: 99999 });
  });
  return erros;
}

export function validarTudo({ loja, categorias, produtos }) {
  const lista = listaDeCategorias(categorias);
  const slugs = lista
    ? new Set(lista.filter((c) => c && typeof c.slug === 'string').map((c) => c.slug))
    : null;
  return [...validarLoja(loja), ...validarCategorias(categorias), ...validarProdutos(produtos, slugs)];
}

export function formatar(e) {
  return e.campo ? `${e.local}: "${e.campo}" ${e.mensagem}` : `${e.local}: ${e.mensagem}`;
}
