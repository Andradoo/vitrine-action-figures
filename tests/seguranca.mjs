import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fila = [];
function teste(id, nome, fn) { fila.push({ id, nome, fn }); }
const RLO = String.fromCodePoint(0x202e);
const ZW = String.fromCodePoint(0x200b);
const ler = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', ...opts });

function dadosValidos() {
  return {
    loja: {
      nome: 'Loja Teste', descricao: 'Vitrine de teste.', contaMercadoLivre: 'LOJA_TESTE_OFICIAL',
      linkMercadoLivre: 'https://www.mercadolivre.com.br/pagina/lojateste', linkShopee: 'https://shopee.com.br/lojateste',
      sobre: 'Loja de action figures.\n\nVendemos só pelo Mercado Livre e pela Shopee.',
      contato: { whatsapp: '5511912345678', email: 'contato@lojateste.com.br', instagram: '@loja.teste' }, cidade: 'São Paulo / SP',
      aviso: 'Vendas só pelos anúncios oficiais.\nNão pedimos Pix fora da plataforma.',
    },
    categorias: { categorias: [
      { slug: 'dragon-ball', nome: 'Dragon Ball', icone: 'espada', ordem: 1, visivel: true },
      { slug: 'games', nome: 'Games', icone: 'controle', ordem: 2, visivel: false },
    ] },
    produtos: [
      { id: 'goku', nome: 'Goku', categoria: 'dragon-ball', imagem: '/img/produtos/goku.webp', link: 'https://produto.mercadolivre.com.br/MLB-1', destaque: true, publicado: true, ordem: 1 },
      { id: 'rascunho', nome: 'Rascunho oculto', imagem: '/img/produtos/x.webp', link: 'https://shopee.com.br/x-i.1.2', publicado: false },
    ],
  };
}
function escreverDados(dir, dados) {
  fs.mkdirSync(path.join(dir, 'src/data'), { recursive: true });
  for (const [n, v] of Object.entries(dados)) fs.writeFileSync(path.join(dir, `src/data/${n}.json`), JSON.stringify(v, null, 2));
}
function copiaMinima(prefixo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefixo));
  fs.mkdirSync(path.join(dir, 'scripts/lib'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'public/assets/js'), { recursive: true });
  for (const a of ['scripts/validar-dados.mjs', 'scripts/build.mjs', 'scripts/lib/validacao.mjs', 'public/assets/js/validar-url.js']) {
    fs.copyFileSync(path.join(RAIZ, a), path.join(dir, a));
  }
  return dir;
}
function rodarPrebuild(produtos) {
  const dir = copiaMinima('teste-prebuild-');
  try {
    escreverDados(dir, { ...dadosValidos(), produtos });
    const r = node([path.join(dir, 'scripts/validar-dados.mjs')]);
    return { status: r.status, saida: r.stdout + r.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
let seq = 0;
const valido = (link, extra = {}) => ({ id: 'teste-' + ++seq, nome: 'Teste', imagem: '/img/produtos/teste.webp', link, ...extra });
const comLink = (extra) => valido('https://shopee.com.br/x', extra);

teste('T01', 'Validador de links: testes unitários', () => {
  const r = node(['--test', path.join(RAIZ, 'tests/validar-url.test.mjs')]);
  if (r.status !== 0) throw new Error('testes falharam:\n' + r.stdout.slice(-600));
  return (r.stdout.match(/ℹ pass (\d+)/) || [])[1] + ' testes passaram';
});

teste('T02', 'Prebuild aceita links válidos do Mercado Livre e da Shopee', () => {
  const r = rodarPrebuild([
    valido('https://produto.mercadolivre.com.br/MLB-1'), valido('https://www.mercadolivre.com.br/p/MLB2'),
    valido('https://mercadolivre.com.br'), valido('https://shopee.com.br/x-i.1.2'), valido('https://www.shopee.com.br/product/1/2'),
    comLink({ imagem: '/img/produtos/goku_ssj-2.v2.webp', personalizado: true, preco: null, ordem: null }),
  ]);
  if (r.status !== 0) throw new Error('recusou produtos válidos:\n' + r.saida);
  return '6 produtos aceitos';
});

teste('T03', 'Prebuild recusa links, imagens e nomes maliciosos', () => {
  const casos = [
    ['http', valido('http://produto.mercadolivre.com.br/MLB-1')],
    ['usuario@host', valido('https://mercadolivre.com.br@golpe.com/x')],
    ['dominio parecido', valido('https://mercadolivre.com.br.golpe.com/x')],
    ['subdominio fora da lista', valido('https://lista.mercadolivre.com.br/x')],
    ['link curto ML', valido('https://mercadolivre.com/sec/abc')],
    ['link curto Shopee', valido('https://s.shopee.com.br/abc')],
    ['link curto shp.ee', valido('https://shp.ee/abc')],
    ['barra invertida', valido('https://shopee.com.br\\@golpe.com')],
    ['maiusculas', valido('HTTPS://SHOPEE.COM.BR/x')],
    ['porta', valido('https://shopee.com.br:8443/x')],
    ['tab no esquema', valido('ht\ttps://shopee.com.br/x')],
    ['javascript:', valido('javascript:alert(1)')],
    ['imagem externa', comLink({ imagem: 'https://golpe.com/x.webp' })],
    ['imagem com ../', comLink({ imagem: '/img/produtos/../../x.png' })],
    ['imagem svg', comLink({ imagem: '/img/produtos/x.svg' })],
    ['imagem com maiúscula', comLink({ imagem: '/img/produtos/Goku.webp' })],
    ['imagem com espaço', comLink({ imagem: '/img/produtos/goku ssj.webp' })],
    ['imagem com %2f', comLink({ imagem: '/img/produtos/..%2fx.webp' })],
    ['imagem em subpasta', comLink({ imagem: '/img/produtos/a/x.webp' })],
    ['nome com 121 caracteres', comLink({ nome: 'x'.repeat(121) })],
    ['nome nao textual', comLink({ nome: 123 })],
    ['nome com inversao de texto (U+202E)', comLink({ nome: 'Goku' + RLO + 'odaicifo' })],
    ['categoria inexistente', comLink({ categoria: 'nao-existe' })],
    ['id repetido', comLink()],
    ['id com ../', comLink({ id: '../x' })],
    ['campo desconhecido', comLink({ onclick: 'alert(1)' })],
    ['preco negativo', comLink({ preco: -1 })],
    ['publicado como texto', comLink({ publicado: 'sim' })],
    ['personalizado como texto', comLink({ personalizado: 'sim' })],
    ['segundo produto personalizado', comLink({ personalizado: true })],
  ];
  casos.find((c) => c[0] === 'id repetido')[1].id = casos[0][1].id;
  casos[0][1].personalizado = true;
  const r = rodarPrebuild(casos.map((c) => c[1]));
  if (r.status !== 1) throw new Error('o prebuild deveria sair com código 1, saiu com ' + r.status);
  const passaram = casos.filter((_, i) => !new RegExp(`produto \\[${i}\\]`).test(r.saida)).map((c) => c[0]);
  if (passaram.length) throw new Error('passaram sem erro: ' + passaram.join(', '));
  return `${casos.length} casos recusados, todos com índice e motivo`;
});

teste('T04', 'Nenhum link externo fora da allowlist no repositório', () => {
  const r = node([path.join(RAIZ, 'scripts/verificar-links.mjs')]);
  if (r.status !== 0) throw new Error(r.stdout + r.stderr);
  return r.stdout.trim().replace(/^✔ /, '');
});

teste('T05', '.gitignore cobre .env, .dev.vars, dist/, node_modules/', () => {
  const devemIgnorar = ['.env', '.env.local', '.dev.vars', '.dev.vars.production', 'worker/.dev.vars', '.wrangler/x', 'dist/index.html', 'node_modules/x/i.js'];
  const devemVersionar = ['.env.example', '.dev.vars.example', 'package-lock.json'];
  const ignorado = (f) => spawnSync('git', ['check-ignore', '-q', f], { cwd: RAIZ }).status === 0;
  const erros = [...devemIgnorar.filter((f) => !ignorado(f)).map((f) => 'não ignora ' + f), ...devemVersionar.filter(ignorado).map((f) => 'ignora ' + f)];
  if (erros.length) throw new Error(erros.join('; '));
  return `${devemIgnorar.length} ignorados, ${devemVersionar.length} versionados`;
});

teste('T06', 'gitleaks: nenhum segredo no histórico e nos arquivos', () => {
  const candidatos = ['gitleaks'];
  const base = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft/WinGet/Packages');
  if (base && fs.existsSync(base)) for (const d of fs.readdirSync(base)) if (d.startsWith('Gitleaks.Gitleaks_')) candidatos.push(path.join(base, d, 'gitleaks.exe'));
  const bin = candidatos.find((c) => spawnSync(c, ['version'], { encoding: 'utf8' }).status === 0);
  if (!bin) throw new Error('gitleaks não instalado (winget install Gitleaks.Gitleaks)');
  for (const modo of [['git', RAIZ], ['dir', RAIZ]]) {
    const r = spawnSync(bin, [...modo, '--redact', '--no-banner', '--exit-code', '1'], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`gitleaks ${modo[0]} encontrou algo:\n` + (r.stdout + r.stderr).slice(-800));
  }
  const hook = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: RAIZ, encoding: 'utf8' }).stdout.trim();
  if (hook !== '.githooks') throw new Error('hook de pre-commit não ativado (git config core.hooksPath .githooks)');
  return 'histórico e pasta limpos; hook de pre-commit ativo';
});

teste('T07', '_headers com CSP, HSTS, nosniff, Referrer-Policy, frame-ancestors, Permissions-Policy', () => {
  const h = ler('public/_headers');
  const exigidos = ['Content-Security-Policy:', 'Strict-Transport-Security:', 'X-Content-Type-Options: nosniff', 'Referrer-Policy:', 'Permissions-Policy:', 'X-Frame-Options: DENY'];
  const faltam = exigidos.filter((x) => !h.includes(x));
  const csp = (h.match(/Content-Security-Policy: (.+)/) || [])[1] || '';
  for (const d of ["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'none'"]) if (!csp.includes(d)) faltam.push('CSP sem ' + d);
  for (const proibido of ["'unsafe-inline'", "'unsafe-eval'", '*']) if (csp.split(/[\s;]+/).includes(proibido)) faltam.push('CSP com ' + proibido);
  for (const d of csp.split(';').map((x) => x.trim().split(/\s+/))) {
    if (['script-src', 'default-src'].includes(d[0])) for (const v of d.slice(1)) if (/^(https?|data|blob):$/.test(v)) faltam.push(`CSP ${d[0]} com fonte de esquema ${v}`);
  }
  if (!/max-age=(\d+)/.test(h) || +h.match(/max-age=(\d+)/)[1] < 31536000) faltam.push('HSTS com max-age menor que 1 ano');
  if (faltam.length) throw new Error(faltam.join('; '));
  return '6 cabeçalhos; CSP sem unsafe-inline/unsafe-eval/curingas';
});

teste('T08', 'Sem innerHTML/insertAdjacentHTML/document.write/eval/new Function no código', () => {
  const achados = [];
  const varrer = (dir) => {
    for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const rel = path.join(dir, e.name);
      if (e.isDirectory()) varrer(rel);
      else if (/\.(m?js|html)$/.test(e.name) && rel !== path.join('tests', 'seguranca.mjs')) {
        ler(rel).split('\n').forEach((l, i) => {
          if (/\.(inner|outer)HTML\s*\+?=|insertAdjacentHTML\(|document\.write(ln)?\(|\beval\(|\bFunction\(/.test(l)) achados.push(`${rel}:${i + 1}`);
        });
      }
    }
  };
  ['public', 'scripts', 'tests'].forEach(varrer);
  if (achados.length) throw new Error(achados.join(', '));
  return 'nenhum uso encontrado';
});

teste('T09', 'Nenhum script de terceiros na vitrine (no painel, só o Sveltia com SRI)', () => {
  const externos = [];
  let sveltia = 0;
  const paginas = [];
  const varrer = (dir) => { for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) { const rel = dir + '/' + e.name; if (e.isDirectory()) varrer(rel); else if (e.name.endsWith('.html')) paginas.push(rel); } };
  varrer('public');
  for (const p of paginas) {
    for (const tag of ler(p).match(/<script\b[^>]*>/g) || []) {
      const src = (tag.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/) || [])[1];
      if (!src || !/^(https?:)?\/\//.test(src)) continue;
      const ehSveltia = p === 'public/admin/index.html' && /^https:\/\/cdn\.jsdelivr\.net\/npm\/@sveltia\/cms@\d+\.\d+\.\d+\/dist\/sveltia-cms\.js$/.test(src)
        && /\bintegrity="sha384-[A-Za-z0-9+/=]{64}"/.test(tag) && /\bcrossorigin="anonymous"/.test(tag);
      if (ehSveltia) sveltia++; else externos.push(`${p}: ${src}`);
    }
    if (/<script(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/.test(ler(p))) externos.push(`${p}: script inline`);
  }
  if (externos.length) throw new Error(externos.join('; '));
  return `${paginas.length} páginas: vitrine só com scripts locais; painel com ${sveltia} externo (Sveltia, versão fixa + SRI)`;
});

teste('T10', 'Lockfile versionado, Node fixo, Dependabot com cooldown', () => {
  const erros = [];
  if (spawnSync('git', ['ls-files', '--error-unmatch', 'package-lock.json'], { cwd: RAIZ }).status !== 0) erros.push('package-lock.json não está no git');
  const pkg = JSON.parse(ler('package.json'));
  const nvmrc = ler('.nvmrc').trim();
  if (!pkg.engines || !pkg.engines.node || !pkg.engines.node.includes(`>=${nvmrc}`)) erros.push(`engines.node (${pkg.engines && pkg.engines.node}) não bate com .nvmrc (${nvmrc})`);
  if (!/engine-strict\s*=\s*true/.test(ler('.npmrc'))) erros.push('.npmrc sem engine-strict=true');
  const dep = ler('.github/dependabot.yml');
  if ((dep.match(/cooldown:/g) || []).length < 2) erros.push('Dependabot sem cooldown em todos os ecossistemas');
  if (!/package-lock\.json -linguist-generated/.test(ler('.gitattributes'))) erros.push('diff do lockfile escondido nos PRs');
  if (erros.length) throw new Error(erros.join('; '));
  return `Node ${nvmrc} (engines ${pkg.engines.node}, engine-strict); Dependabot npm + actions com cooldown`;
});

teste('T11', 'npm audit sem vulnerabilidades', () => {
  const r = spawnSync('npm', ['audit', '--engine-strict=false'], { cwd: RAIZ, encoding: 'utf8', shell: true });
  if (!/found 0 vulnerabilities/.test(r.stdout + r.stderr)) throw new Error((r.stdout + r.stderr).slice(-500));
  return 'found 0 vulnerabilities';
});

teste('T12', 'Prebuild aprova os dados reais (src/data/*.json)', () => {
  const r = node([path.join(RAIZ, 'scripts/validar-dados.mjs')]);
  if (r.status !== 0) throw new Error((r.stdout + r.stderr).trim());
  return r.stdout.trim().replace(/^✔ /, '');
});

teste('T13', 'Loja: nome, rodapé, Sobre e contatos validados (WhatsApp só dígitos, e-mail e Instagram fechados)', async () => {
  const { validarLoja } = await import(pathToFileURL(path.join(RAIZ, 'scripts/lib/validacao.mjs')).href);
  const base = dadosValidos().loja;
  const deBase = validarLoja(base);
  if (deBase.length) throw new Error('recusou loja válida: ' + deBase.map((e) => `${e.campo} ${e.mensagem}`).join('; '));
  if (validarLoja({ nome: 'Só o nome' }).length) throw new Error('recusou loja só com o nome (os outros campos são opcionais)');
  for (const contato of [undefined, null, {}, { whatsapp: '' }, { whatsapp: null }, { whatsapp: '', email: '', instagram: '' }]) {
    const r = validarLoja({ ...base, contato });
    if (r.length) throw new Error('recusou contato opcional ' + JSON.stringify(contato) + ': ' + r.map((e) => `${e.campo} ${e.mensagem}`).join('; '));
  }
  const casos = [
    ['nome vazio', { nome: '' }, 'nome'],
    ['nome só com espaços', { nome: '   ' }, 'nome'],
    ['nome não textual', { nome: 42 }, 'nome'],
    ['nome com 61 caracteres', { nome: 'x'.repeat(61) }, 'nome'],
    ['nome com inversão de texto (U+202E)', { nome: 'Loja' + RLO + 'laicifo' }, 'nome'],
    ['conta com espaço de largura zero', { contaMercadoLivre: 'LOJA' + ZW + '_OFICIAL' }, 'contaMercadoLivre'],
    ['conta com quebra de linha', { contaMercadoLivre: 'LOJA\nOFICIAL' }, 'contaMercadoLivre'],
    ['link do ML apontando para a Shopee', { linkMercadoLivre: 'https://shopee.com.br/x' }, 'linkMercadoLivre'],
    ['link do ML com domínio parecido', { linkMercadoLivre: 'https://mercadolivre.com.br.golpe.com/x' }, 'linkMercadoLivre'],
    ['link do ML em http', { linkMercadoLivre: 'http://www.mercadolivre.com.br/x' }, 'linkMercadoLivre'],
    ['link da Shopee curto', { linkShopee: 'https://s.shopee.com.br/x' }, 'linkShopee'],
    ['link da Shopee javascript:', { linkShopee: 'javascript:alert(1)' }, 'linkShopee'],
    ['WhatsApp no lugar antigo (fora de contato)', { whatsapp: '5511912345678' }, 'whatsapp'],
    ['e-mail no lugar antigo (fora de contato)', { email: 'contato@lojateste.com.br' }, 'email'],
    ['Instagram no lugar antigo (fora de contato)', { instagram: '@loja.teste' }, 'instagram'],
    ['contato.instagram como link', { contato: { instagram: 'https://instagram.com/golpe' } }, 'contato.instagram'],
    ['contato.instagram com caminho', { contato: { instagram: 'golpe/../x' } }, 'contato.instagram'],
    ['contato.email com HTML', { contato: { email: '<b>x</b>@golpe.com' } }, 'contato.email'],
    ['contato.email com cópia escondida (?cc=)', { contato: { email: 'x?cc=vitima@golpe.com' } }, 'contato.email'],
    ['contato.email com espaço', { contato: { email: 'a b@golpe.com' } }, 'contato.email'],
    ['contato.email com quebra de linha', { contato: { email: 'a@golpe.com\nBcc: b@golpe.com' } }, 'contato.email'],
    ['contato.email javascript:', { contato: { email: 'javascript:alert(1)//@golpe.com' } }, 'contato.email'],
    ['contato.email com espaço de largura zero', { contato: { email: 'contato' + ZW + '@golpe.com' } }, 'contato.email'],
    ['sobre com 3001 caracteres', { sobre: 'x'.repeat(3001) }, 'sobre'],
    ['sobre com inversão de texto (U+202E)', { sobre: 'Loja' + RLO + 'laicifo' }, 'sobre'],
    ['contato.whatsapp com +', { contato: { whatsapp: '+5511912345678' } }, 'contato.whatsapp'],
    ['contato.whatsapp com espaço e hífen', { contato: { whatsapp: '55 11 91234-5678' } }, 'contato.whatsapp'],
    ['contato.whatsapp com letras', { contato: { whatsapp: '55119abc45678' } }, 'contato.whatsapp'],
    ['contato.whatsapp começando com 0', { contato: { whatsapp: '011912345678' } }, 'contato.whatsapp'],
    ['contato.whatsapp curto (7 dígitos)', { contato: { whatsapp: '1234567' } }, 'contato.whatsapp'],
    ['contato.whatsapp longo (16 dígitos)', { contato: { whatsapp: '5511912345678901' } }, 'contato.whatsapp'],
    ['contato.whatsapp com parâmetro na URL', { contato: { whatsapp: '5511912345678?text=golpe' } }, 'contato.whatsapp'],
    ['contato.whatsapp com caminho', { contato: { whatsapp: '5511912345678/../golpe' } }, 'contato.whatsapp'],
    ['contato.whatsapp com quebra de linha no fim', { contato: { whatsapp: '5511912345678\n' } }, 'contato.whatsapp'],
    ['contato.whatsapp como número', { contato: { whatsapp: 5511912345678 } }, 'contato.whatsapp'],
    ['contato como texto', { contato: '5511912345678' }, 'contato'],
    ['contato como lista', { contato: ['5511912345678'] }, 'contato'],
    ['campo desconhecido em contato', { contato: { whatsapp: '5511912345678', link: 'https://golpe.com' } }, 'contato.link'],
    ['aviso com 401 caracteres', { aviso: 'x'.repeat(401) }, 'aviso'],
    ['campo desconhecido', { script: 'alert(1)' }, 'script'],
    ['campo __proto__', JSON.parse('{"__proto__": {"x": 1}}'), '__proto__'],
  ];
  const passaram = casos.filter(([, mudanca, campo]) => !validarLoja({ ...base, ...mudanca }).some((e) => e.campo === campo)).map((c) => c[0]);
  if (passaram.length) throw new Error('passaram sem erro: ' + passaram.join(', '));
  const dica = validarLoja({ ...base, whatsapp: '5511912345678' }).find((e) => e.campo === 'whatsapp');
  if (!dica || !dica.mensagem.includes('contato.whatsapp')) throw new Error('o erro do campo antigo não diz o lugar novo: ' + (dica && dica.mensagem));
  return `loja válida aceita; ${casos.length} casos recusados no campo certo; campo antigo aponta o lugar novo`;
});

teste('T14', 'Categorias: slug/nome únicos, ícone da lista, produto só em categoria existente', async () => {
  const { validarCategorias, validarTudo } = await import(pathToFileURL(path.join(RAIZ, 'scripts/lib/validacao.mjs')).href);
  const base = dadosValidos().categorias;
  if (validarCategorias(base).length) throw new Error('recusou categorias válidas');
  const casos = [
    ['slug repetido', (c) => { c[1].slug = 'dragon-ball'; }, 'slug'],
    ['nome repetido (maiúsculas)', (c) => { c[1].nome = 'DRAGON BALL'; }, 'nome'],
    ['slug com espaço e maiúscula', (c) => { c[0].slug = 'Dragon Ball'; }, 'slug'],
    ['slug com ../', (c) => { c[0].slug = '../x'; }, 'slug'],
    ['nome vazio', (c) => { c[0].nome = ''; }, 'nome'],
    ['nome com inversão de texto', (c) => { c[0].nome = 'Dragon' + RLO + 'Ball'; }, 'nome'],
    ['ícone fora da lista', (c) => { c[0].icone = 'caveira'; }, 'icone'],
    ['ordem fracionada', (c) => { c[0].ordem = 1.5; }, 'ordem'],
    ['visível como texto', (c) => { c[0].visivel = 'sim'; }, 'visivel'],
    ['campo desconhecido', (c) => { c[0].onclick = 'x'; }, 'onclick'],
  ];
  const passaram = casos.filter(([, mudar, campo]) => {
    const c = JSON.parse(JSON.stringify(base));
    mudar(c.categorias);
    return !validarCategorias(c).some((e) => e.campo === campo);
  }).map((c) => c[0]);
  if (!validarCategorias(base.categorias).length) passaram.push('lista solta (formato antigo, sem { "categorias": ... })');
  if (!validarCategorias({ ...base, extra: 1 }).some((e) => e.campo === 'extra')) passaram.push('campo a mais no arquivo');
  if (passaram.length) throw new Error('passaram sem erro: ' + passaram.join(', '));
  const d = dadosValidos();
  d.categorias.categorias = d.categorias.categorias.filter((c) => c.slug !== 'dragon-ball');
  if (!validarTudo(d).some((e) => e.arquivo === 'produtos' && e.campo === 'categoria')) throw new Error('aceitou produto apontando para categoria excluída');
  return `${casos.length + 2} casos recusados (inclui formato do arquivo); categoria em uso não pode sumir`;
});

teste('T15', 'Prévia local: só 127.0.0.1, só leitura, não sai de public/, cabeçalhos do _headers', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teste-dev-'));
  let proc;
  try {
    fs.cpSync(path.join(RAIZ, 'public'), path.join(dir, 'public'), { recursive: true });
    escreverDados(dir, dadosValidos());
    fs.writeFileSync(path.join(dir, 'segredo.txt'), 'NAO-PODE-SAIR');
    proc = spawn(process.execPath, [path.join(RAIZ, 'scripts/dev.mjs')], { env: { ...process.env, DEV_RAIZ: dir, PORTA: '0' } });
    const porta = await new Promise((ok, falha) => {
      let saida = '';
      proc.stdout.on('data', (d) => { saida += d; const m = saida.match(/127\.0\.0\.1:(\d+)/); if (m) ok(Number(m[1])); });
      proc.stderr.on('data', (d) => { saida += d; });
      proc.on('exit', (c) => falha(new Error(`a prévia saiu (código ${c}): ${saida}`)));
      setTimeout(() => falha(new Error('a prévia não iniciou em 10 s: ' + saida)), 10000);
    });
    const pedir = (metodo, caminho, { headers = {}, corpo } = {}) => new Promise((ok, falha) => {
      const h = { Host: `127.0.0.1:${porta}`, ...headers };
      const r = http.request({ host: '127.0.0.1', port: porta, method: metodo, path: caminho, headers: h }, (resp) => {
        let b = '';
        resp.setEncoding('utf8');
        resp.on('data', (d) => { b += d; });
        resp.on('end', () => ok({ status: resp.statusCode, headers: resp.headers, corpo: b }));
      });
      r.on('error', (e) => falha(new Error(`${metodo} ${caminho}: ${e.message}`)));
      if (corpo !== undefined) r.write(corpo);
      r.end();
    });
    const falhas = [];
    let verificacoes = 0;
    const esperar = (nome, condicao) => { verificacoes++; if (!condicao) falhas.push(nome); };

    let r = await pedir('GET', '/');
    const cspSite = r.headers['content-security-policy'] || '';
    esperar('site abre com a CSP do site (Trusted Types), sem HSTS e sem cache', r.status === 200 && /require-trusted-types-for/.test(cspSite) && !r.headers['strict-transport-security'] && r.headers['cache-control'] === 'no-store');
    r = await pedir('GET', '/admin/');
    const cspPainel = r.headers['content-security-policy'] || '';
    esperar('/admin/ com UMA CSP, a do painel (sem Trusted Types), e noindex', r.status === 200 && /https:\/\/cdn\.jsdelivr\.net/.test(cspPainel)
      && !/trusted-types/.test(cspPainel) && (cspPainel.match(/default-src/g) || []).length === 1 && /noindex/.test(r.headers['x-robots-tag'] || ''));
    r = await pedir('GET', '/admin');
    esperar('/admin redireciona para /admin/', r.status === 301 && r.headers.location === '/admin/');
    r = await pedir('GET', '/admin/config.yml');
    esperar('config.yml do painel servido', r.status === 200 && /media_folder/.test(r.corpo));
    r = await pedir('GET', '/', { headers: { Host: `golpe.example:${porta}` } });
    esperar('Host de outro domínio recusado (DNS rebinding)', r.status === 403);

    const caminhos = ['/..%2fsegredo.txt', '/..%5csegredo.txt', '/%2e%2e/segredo.txt', '/assets/..%2F..%2Fsegredo.txt',
      '/.%2e/.%2e/segredo.txt', '/C:%5cWindows%5cwin.ini', '/_headers', '/%00.html', '/src/data/loja.json',
      '/data/segredo.json', '/.gitignore', '/admin/..%2f..%2fsegredo.txt'];
    for (const c of caminhos) {
      r = await pedir('GET', c);
      esperar('caminho recusado: ' + c, (r.status === 404 || r.status === 400) && !/NAO-PODE-SAIR|"engines"|Content-Security/.test(r.corpo));
    }
    for (const m of ['PUT', 'POST', 'DELETE']) {
      r = await pedir(m, '/data/loja.json', { headers: { 'Content-Type': 'application/json' }, corpo: '{"nome":"x"}' });
      esperar(`${m} recusado (a prévia só lê)`, r.status === 405);
    }
    r = await pedir('GET', '/data/produtos.json');
    esperar('dados da prévia sem o produto oculto', r.status === 200 && !/rascunho/.test(r.corpo) && /goku/.test(r.corpo));
    esperar('sem CORS', !r.headers['access-control-allow-origin']);
    r = await pedir('GET', '/data/categorias.json');
    esperar('categorias da prévia: só a lista, como no build', r.status === 200 && Array.isArray(JSON.parse(r.corpo)));

    const ip = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === 'IPv4' && !i.internal);
    if (ip) {
      const conectou = await new Promise((ok) => {
        const sock = net.connect(porta, ip.address);
        sock.on('connect', () => { sock.destroy(); ok(true); });
        sock.on('error', () => ok(false));
        setTimeout(() => { sock.destroy(); ok(false); }, 2000);
      });
      esperar(`não atende pela rede (${ip.address})`, !conectou);
    }
    if (falhas.length) throw new Error(falhas.join('; '));
    return `${verificacoes} verificações: cabeçalhos do site e do painel, Host, ${caminhos.length} caminhos maliciosos, só leitura${ip ? ', só 127.0.0.1' : ''}`;
  } finally {
    if (proc) proc.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

teste('T16', 'Build: produto oculto fora, só o painel Sveltia vai junto; dado inválido cancela', () => {
  const dir = copiaMinima('teste-build-');
  try {
    fs.cpSync(path.join(RAIZ, 'public'), path.join(dir, 'public'), { recursive: true });
    escreverDados(dir, dadosValidos());
    let r = node([path.join(dir, 'scripts/build.mjs')]);
    if (r.status !== 0) throw new Error('build com dados válidos falhou:\n' + r.stdout + r.stderr);
    const dist = path.join(dir, 'dist');
    const produtos = JSON.parse(fs.readFileSync(path.join(dist, 'data/produtos.json'), 'utf8'));
    const erros = [];
    if (produtos.some((p) => p.id === 'rascunho')) erros.push('produto oculto foi publicado');
    if (!produtos.some((p) => p.id === 'goku')) erros.push('produto publicado sumiu');
    for (const n of ['loja', 'categorias']) if (!fs.existsSync(path.join(dist, `data/${n}.json`))) erros.push(`faltou data/${n}.json`);
    if (!fs.existsSync(path.join(dist, 'admin/index.html')) || !fs.existsSync(path.join(dist, 'admin/config.yml'))) erros.push('painel Sveltia (public/admin) não foi para o dist/');
    const painel = fs.existsSync(path.join(dist, 'admin')) ? fs.readdirSync(path.join(dist, 'admin')).sort().join() : '';
    if (painel !== 'config.yml,index.html') erros.push(`dist/admin com arquivos além do Sveltia: ${painel}`);
    if (fs.existsSync(path.join(dist, 'src'))) erros.push('src/ dentro do dist/');
    if (!Array.isArray(JSON.parse(fs.readFileSync(path.join(dist, 'data/categorias.json'), 'utf8')))) erros.push('data/categorias.json do site não é a lista');
    const ruins = dadosValidos();
    ruins.loja.nome = '';
    escreverDados(dir, ruins);
    fs.rmSync(dist, { recursive: true, force: true });
    r = node([path.join(dir, 'scripts/build.mjs')]);
    if (r.status === 0 || fs.existsSync(dist)) erros.push('build com loja sem nome não foi cancelado');
    if (erros.length) throw new Error(erros.join('; '));
    return 'oculto fora, publicado dentro, /admin só com o Sveltia, sem src/; loja sem nome cancela o build';
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

teste('T17', 'Painel Sveltia: versão fixa + SRI, CSP própria no /admin, config só com src/data e fotos locais', async () => {
  const erros = [];
  const html = ler('public/admin/index.html');
  const tags = html.match(/<script\b[^>]*>/g) || [];
  const m = html.match(/<script src="(https:\/\/cdn\.jsdelivr\.net\/npm\/@sveltia\/cms@(\d+\.\d+\.\d+)\/dist\/sveltia-cms\.js)" integrity="(sha384-[A-Za-z0-9+/=]{64})" crossorigin="anonymous"><\/script>/);
  if (tags.length !== 1 || !m) erros.push('index.html precisa de UM script: o Sveltia com versão exata, integrity sha384 e crossorigin');

  const cfg = ler('public/admin/config.yml');
  const files = [...cfg.matchAll(/^\s+file: (\S+)/gm)].map((x) => x[1]);
  const arquivos = files.filter((x) => /[/.]/.test(x)).sort();
  const refs = files.filter((x) => !/[/.]/.test(x));
  if (arquivos.join() !== 'src/data/categorias.json,src/data/loja.json,src/data/produtos.json') erros.push('config.yml edita outros arquivos: ' + arquivos.join(', '));
  for (const r of refs) if (!new RegExp(`^\\s+- name: ${r}\\s*\\n\\s+label: .*\\n\\s+file: src/data/${r}\\.json`, 'm').test(cfg)) erros.push('seletor aponta para arquivo inexistente no config: ' + r);
  for (const a of arquivos) if (!fs.existsSync(path.join(RAIZ, a))) erros.push('config.yml aponta para arquivo que não existe: ' + a);
  if (!/^media_folder: public\/img\/produtos\s*$/m.test(cfg) || !/^public_folder: \/img\/produtos\s*$/m.test(cfg)) erros.push('fotos fora de public/img/produtos');
  if (!/^\s+choose_url: false\s*$/m.test(cfg)) erros.push('campo de foto aceita URL externa');
  const accept = (cfg.match(/^\s+accept: '([^']*)'/m) || [])[1] || '';
  if (!accept || /svg/i.test(accept)) erros.push('campo de foto sem "accept" ou aceitando SVG');
  if (!/^\s+format: webp\s*$/m.test(cfg)) erros.push('fotos sem conversão para WebP (que apaga o EXIF)');
  if (!/^\s+name: github\s*$/m.test(cfg)) erros.push('backend não é o GitHub');
  const padraoLink = (cfg.match(/- name: link\n(?:\s+\w+: .*\n)*?\s+pattern: \['([^']*)'/) || [])[1];
  if (!padraoLink) erros.push('campo "link" do produto sem pattern');
  else {
    const re = new RegExp(padraoLink);
    const bons = ['https://produto.mercadolivre.com.br/MLB-123-goku', 'https://www.mercadolivre.com.br/p/MLB123?x=1#y', 'https://mercadolivre.com.br'];
    const ruins = ['http://www.mercadolivre.com.br/x', 'https://user:senha@www.mercadolivre.com.br/x', 'https://www.mercadolivre.com.br:8080/x', 'https://shopee.com.br/x',
      'https://mercadolivre.com.br.golpe.com/x', 'https://mercadolivre.com/sec/x', 'https://www.mercadolivre.com.br/x y', 'https://www.mercadolivre.com.br\\@golpe.com',
      'https://www.mercadolivre.com.br/@golpe.com', 'javascript:alert(1)', 'https://golpe.com/?https://www.mercadolivre.com.br/'];
    const recusouBom = bons.filter((u) => !re.test(u)), aceitouRuim = ruins.filter((u) => re.test(u));
    if (recusouBom.length) erros.push('pattern do link recusa link válido: ' + recusouBom.join(' '));
    if (aceitouRuim.length) erros.push('pattern do link aceita: ' + aceitouRuim.join(' '));
  }

  const linhas = ler('public/_headers').split(/\r?\n/);
  const iSite = linhas.findIndex((l) => l.trim() === '/*');
  const iPainel = linhas.findIndex((l) => l.trim() === '/admin/*');
  if (iSite < 0 || iPainel < iSite) erros.push('_headers: bloco /admin/* ausente ou antes do /*');
  const bloco = [];
  for (const l of linhas.slice(iPainel + 1)) { if (!/^\s+\S/.test(l)) break; bloco.push(l.trim()); }
  if (bloco[0] !== '! Content-Security-Policy') erros.push('_headers: /admin/* não começa removendo a CSP do site');
  const csp = ((bloco.find((l) => l.startsWith('Content-Security-Policy:')) || '').split(':').slice(1).join(':')).trim();
  const dirs = Object.fromEntries(csp.split(';').map((x) => x.trim().split(/\s+/)).filter((x) => x[0]).map((x) => [x[0], x.slice(1)]));
  for (const d of ['default-src', 'frame-ancestors', 'object-src', 'base-uri', 'form-action']) if ((dirs[d] || []).join(' ') !== "'none'") erros.push(`CSP do painel: ${d} precisa ser 'none'`);
  const script = dirs['script-src'] || [];
  const largos = script.filter((v) => ["'unsafe-inline'", "'unsafe-eval'", '*', 'https:', 'http:', 'data:', 'blob:'].includes(v));
  if (largos.length) erros.push('CSP do painel: script-src aberto demais: ' + largos.join(' '));
  if (!script.includes('https://cdn.jsdelivr.net')) erros.push('CSP do painel sem https://cdn.jsdelivr.net (o painel não abriria)');
  if (/trusted-types/.test(csp)) erros.push('CSP do painel com Trusted Types (o Sveltia não funciona com ela)');
  for (const d of ['script-src', 'connect-src', 'style-src', 'font-src', 'img-src']) {
    if ((dirs[d] || []).some((v) => /^https:\/\/unpkg\.com\/?$/.test(v))) erros.push(`CSP do painel: ${d} libera o unpkg inteiro (use só o caminho do pacote)`);
  }
  if (!(dirs['connect-src'] || []).some((v) => /^https:\/\/[A-Za-z0-9.-]+$/.test(v) && !/(jsdelivr|unpkg|github)/.test(v))) erros.push('CSP do painel sem o Worker de login em connect-src');
  if (!(dirs['connect-src'] || []).includes('https://api.github.com')) erros.push('CSP do painel sem api.github.com (não grava no repositório)');
  if (!bloco.some((l) => /^X-Robots-Tag: noindex/.test(l))) erros.push('painel sem X-Robots-Tag: noindex');

  let sri = 'SRI não conferido (sem internet)';
  if (m) {
    try {
      const r = await fetch(m[1], { signal: AbortSignal.timeout(30000) });
      if (r.ok) {
        const calc = 'sha384-' + crypto.createHash('sha384').update(Buffer.from(await r.arrayBuffer())).digest('base64');
        if (calc !== m[3]) erros.push(`integrity não confere com o arquivo do jsDelivr (calculado ${calc})`);
        else sri = 'SRI confere com o arquivo do jsDelivr';
      }
    } catch { }
  }
  if (erros.length) throw new Error(erros.join('; '));
  return `Sveltia ${m[2]} fixo; ${sri}; CSP própria no /admin; edita só ${arquivos.length} arquivos de src/data`;
});

teste('T18', 'Páginas: mesmo topo/rodapé, barra leva a páginas que existem, item atual aceso, sem card fixo', () => {
  const PAGINAS = { 'index.html': ['inicio', 'Início'], 'catalogo.html': ['catalogo', 'Catálogo'], 'sobre.html': ['sobre', 'Sobre'], 'contato.html': ['contato', 'Contato'] };
  const erros = [];
  const blocos = {};
  for (const [arq, [pagina, item]] of Object.entries(PAGINAS)) {
    let html;
    try { html = ler('public/' + arq); } catch { erros.push(`${arq} não existe`); continue; }
    if (!html.includes(`<body data-pagina="${pagina}">`)) erros.push(`${arq}: falta <body data-pagina="${pagina}">`);
    const nav = html.match(/<nav class="scroll menu"[\s\S]*?<\/nav>/);
    if (!nav) { erros.push(`${arq}: sem a barra de navegação`); continue; }
    const itens = [...nav[0].matchAll(/<a class="nav( on)?" href="([^"]*)"( aria-current="page")?>([^<]*)<\/a>/g)];
    const acesos = itens.filter((i) => i[1]).map((i) => i[4]);
    if (itens.length !== 4) erros.push(`${arq}: barra com ${itens.length} itens (esperado 4)`);
    if (acesos.length !== 1 || acesos[0] !== item) erros.push(`${arq}: item aceso ${JSON.stringify(acesos)} (esperado ["${item}"])`);
    if (itens.some((i) => !!i[1] !== !!i[3])) erros.push(`${arq}: item aceso sem aria-current="page" (ou o contrário)`);
    for (const [, , href, , rotulo] of itens) {
      const alvo = href === './' ? 'index.html' : href;
      if (!href || href.startsWith('#') || !fs.existsSync(path.join(RAIZ, 'public', alvo))) erros.push(`${arq}: "${rotulo}" leva a "${href}", que não existe`);
    }
    if (/href="#?"/.test(html)) erros.push(`${arq}: tem link com href="#" ou vazio`);
    if (/<article class="card"/.test(html)) erros.push(`${arq}: tem card fixo no HTML (os cards vêm do produtos.json)`);
    const topo = html.slice(html.indexOf('<header class="topo">'), html.indexOf('</header>')).replace(/ class="nav on"/g, ' class="nav"').replace(/ aria-current="page"/g, '');
    const rodape = html.slice(html.indexOf('<footer class="rodape">'), html.indexOf('</footer>'));
    blocos[arq] = { topo, rodape };
  }
  const base = blocos['index.html'];
  for (const [arq, b] of Object.entries(blocos)) {
    if (!base) break;
    if (b.topo !== base.topo) erros.push(`${arq}: topo diferente do index.html (mude nas 4 páginas)`);
    if (b.rodape !== base.rodape) erros.push(`${arq}: rodapé diferente do index.html (mude nas 4 páginas)`);
  }
  if (erros.length) throw new Error(erros.join('; '));
  return `${Object.keys(blocos).length} páginas com o mesmo topo e rodapé; barra com 4 destinos que existem; nenhum card fixo`;
});

const resultados = [];
for (const t of fila) {
  try {
    const detalhe = await t.fn();
    resultados.push({ id: t.id, nome: t.nome, ok: true, detalhe: detalhe || '' });
  } catch (e) {
    resultados.push({ id: t.id, nome: t.nome, ok: false, detalhe: e.message });
  }
}
const largura = Math.max(...resultados.map((r) => r.nome.length));
for (const r of resultados) console.log(`${r.ok ? 'OK   ' : 'FALHA'}  ${r.id}  ${r.nome.padEnd(largura)}  ${r.detalhe.split('\n')[0]}`);
const falhas = resultados.filter((r) => !r.ok);
for (const f of falhas) console.log(`\n${f.id} — detalhe:\n${f.detalhe}`);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} testes OK`);
process.exit(falhas.length ? 1 : 0);
