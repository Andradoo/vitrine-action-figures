# Plano de testes de segurança — Vitrine Action Figures

**Execução:** 11/12/2026, ampliada em 14/12/2026 (painel Sveltia, busca, páginas de categoria, carrossel novo, botão do WhatsApp na busca sem resultado, listagem só do JSON e páginas Catálogo, Sobre e Contato) · **Ambiente:** Windows 11, Node 24.19 (testes), Microsoft Edge headless, gitleaks 8.30.1
**Base:** branch `estrutura-e-seguranca` (commit `e1ff4fd`) + alterações locais desta data.
**Resultado atual (14/12):** 17/18 testes automáticos OK — a falha é o T12, que acusa os dados reais (nome da loja em branco: o `npm run build` fica bloqueado até preencher) · 11/11 + 12/12 + 28/28 + 18/18 + 52/52 testes de navegador OK (os fluxos de busca e categoria do 2.2 e do 2.4 foram refeitos no 2.5, ver lá) · painel Sveltia: 3/8 OK, 5 pendentes (manuais ou pós-deploy) · 10 testes pós-deploy pendentes · 27 achados: 23 corrigidos e retestados, 2 aceitos (R05, R23), 2 pendentes (R11, R19).

## Como executar

| Grupo | Como rodar | Quando |
|---|---|---|
| T01–T18 (sem navegador) | `npm run test:seguranca` | a cada mudança e antes de publicar |
| N01–N11 (navegador) | passos da coluna "Procedimento", num build servido com o `_headers` | antes de publicar |
| V01–V12, B01–B28, W01–W18, L/M/C/S (2.5), PA01–PA08 (navegador) | vitrine com dados e painel (`npm run dev`), seções 2.1 a 2.5 | depois de mexer na vitrine ou no painel |
| P01–P10 (produção) | comandos da seção 3, contra o domínio real | depois do deploy e após mudar configuração |

## 1. Testes automatizados (T)

| ID | Controle | O que verifica | Esperado | Resultado (14/12) |
|---|---|---|---|---|
| T01 | Allowlist de links | testes unitários do validador (5 hosts exatos, 6 links válidos, 26 golpes) | todos passam | ✅ 3/3 grupos |
| T02 | Prebuild | produtos com links válidos do ML e da Shopee; foto com nome como o Sveltia salva (`_`, `.`); um produto "personalizado"; preço e ordem `null` (campo vazio no Sveltia) | aceitos | ✅ 6 aceitos |
| T03 | Prebuild | 30 ataques: `http`, `usuário@host`, domínio parecido, subdomínio fora da lista, links curtos (`mercadolivre.com/sec`, `s.shopee.com.br`, `shp.ee`), barra invertida, maiúsculas, porta, tab, `javascript:`, imagem externa / com `../` / `.svg` / com maiúscula / com espaço / com `%2f` / em subpasta, nome >120 / não textual / com U+202E, categoria inexistente, id repetido / com `../`, campo desconhecido, preço negativo, `publicado` e `personalizado` como texto, dois produtos "personalizado" | todos recusados, com índice e motivo, saída 1 | ✅ 30/30 recusados |
| T04 | Links no repositório | nenhum `<a href>` externo nem campo de link em JSON (`link`, `url`, `href` e nomes que começam ou terminam com eles, como `linkMercadoLivre`) fora da allowlist, em `public/` e `src/` | nenhum | ✅ 2 links verificados |
| T05 | `.gitignore` | `.env*`, `.dev.vars*`, `.wrangler/`, `dist/`, `node_modules/` ignorados; `.example` e lockfile versionados | 8 ignorados, 3 versionados | ✅ |
| T06 | Segredos | `gitleaks git` (histórico) + `gitleaks dir` (pasta) + hook de pre-commit ativo | nenhum segredo; hook ativo | ✅ |
| T07 | Cabeçalhos | `_headers` com os 6 cabeçalhos (inclui `X-Frame-Options: DENY`); CSP com `default-src 'none'`, `frame-ancestors 'none'`, sem `unsafe-inline`/`unsafe-eval`/`*` e sem fontes de esquema (`https:`, `http:`, `data:`) em `script-src`/`default-src`; HSTS ≥ 1 ano | todos presentes | ✅ |
| T08 | Renderização segura | busca por padrão: `.innerHTML =`/`+=`, `outerHTML`, `insertAdjacentHTML(`, `document.write(`/`writeln(`, `eval(`, `Function(` | nenhum uso | ✅ |
| T09 | Terceiros | nenhum `<script src>` externo (qualquer aspa) nem `<script>` inline com conteúdo nas páginas (`public/**`). Única exceção: o Sveltia em `public/admin/index.html`, e só com versão exata, `integrity` sha384 e `crossorigin` | vitrine só com scripts locais | ✅ 5 páginas; 1 externo (Sveltia com SRI) |
| T10 | Cadeia de suprimentos | lockfile no Git, Node 22 em `.nvmrc` = `engines` + `engine-strict`, Dependabot com cooldown, diff do lockfile visível | tudo presente | ✅ |
| T11 | Dependências | `npm audit` | 0 vulnerabilidades | ✅ 0 (projeto sem dependências) |
| T12 | Dados reais | prebuild sobre `src/data/loja.json`, `categorias.json` e `produtos.json` de verdade | aprovado | ❌ nome da loja em branco + imagens em `/images/...` (R11) |
| T13 | Dados da loja | loja válida aceita; `contato` ausente, `null`, `{}` ou com campos vazios aceito; 41 casos recusados no campo certo: nome vazio/longo/não textual, **U+202E** (inverte o texto) e **espaço de largura zero** (conta "parecida"), quebra de linha na conta, link do ML apontando para a Shopee, domínio parecido, `http`, link curto, `javascript:`, aviso longo, `sobre` longo ou com U+202E, campo desconhecido, `__proto__`; WhatsApp, e-mail ou Instagram **no lugar antigo** (fora de `contato`; o erro diz o lugar novo); **`contato.whatsapp`** com `+`, espaço/hífen, letras, 0 no começo, 7 ou 16 dígitos, `?text=` ou `/../` grudado, quebra de linha no fim, como número; **`contato.email`** com HTML, `?cc=`, espaço, quebra de linha + `Bcc:`, `javascript:`, espaço de largura zero; **`contato.instagram`** como link ou com `/../`; `contato` como texto ou lista; campo desconhecido em `contato` | todos recusados | ✅ 41/41 |
| T14 | Categorias | 12 casos: slug/nome repetidos (inclusive maiúsculas), slug com espaço ou `../`, nome vazio ou com U+202E, ícone fora da lista, ordem fracionada, visível como texto, campo desconhecido, arquivo no formato antigo (lista solta) e campo a mais no arquivo; produto apontando para categoria excluída | todos recusados | ✅ 12/12 + referência |
| T15 | Prévia local (`scripts/dev.mjs`) | 24 verificações: `/` com a CSP do site (Trusted Types), sem HSTS; `/admin/` com **uma** CSP, a do painel, e `noindex`; `/admin` → 301; **Host** de outro domínio (DNS rebinding); **12 caminhos** para sair de `public/` (`..%2f`, `..%5c`, `%2e%2e`, `C:\`, `%00`, `_headers`, `src/`, `.gitignore`); PUT/POST/DELETE recusados (só leitura); dados sem produto oculto e categorias só a lista; sem CORS; **não atende pelo IP da rede** | tudo conforme | ✅ 24/24 |
| T16 | Build | produto `publicado: false` fora do `dist/`; `dist/admin` só com o Sveltia (`index.html` e `config.yml`); `src/` fica fora; `data/categorias.json` do site é a lista; loja sem nome cancela o build e não gera `dist/` | conforme | ✅ |
| T17 | Painel Sveltia | um só script no `/admin`: Sveltia com versão exata + SRI, e o **hash confere com o arquivo do jsDelivr** (precisa de internet); CSP do painel sem Trusted Types, sem o unpkg inteiro (só os caminhos do Sveltia e do `transliterate`) e com o Worker de login no `connect-src`; padrão do link do produto aceita 3 links válidos do Mercado Livre e recusa 11 ataques (`http`, usuário:senha, porta, Shopee, domínio parecido, link curto, espaço, barra invertida, `@`, `javascript:`, ML só na query); `config.yml` edita só os 3 arquivos de `src/data`, fotos só em `public/img/produtos`, sem URL externa, sem SVG, convertidas em WebP, backend GitHub; `_headers`: bloco `/admin/*` depois do `/*`, começando com `! Content-Security-Policy`, com `default-src`/`frame-ancestors`/`object-src`/`base-uri`/`form-action 'none'`, `script-src` sem `unsafe-*`/curinga/esquema, `noindex` | conforme | ✅ 5.7.6, SRI confere |
| T18 | Páginas | `index`, `catalogo`, `sobre` e `contato`: mesmo topo e rodapé (fora o item aceso), 4 itens na barra levando a páginas que existem, só o item da página aceso e com `aria-current="page"`, nenhum `href="#"` ou vazio, nenhum card fixo no HTML. Mutações (rodapé diferente, item com `#`, card fixo): 3/3 detectadas | conforme | ✅ |

**Eficácia dos testes (teste de mutação):** numa cópia do projeto foram quebradas de propósito 11 proteções
(CSP com `unsafe-inline`, `https:` no `script-src`, `X-Frame-Options` removido, `innerHTML =` e `innerHTML +=`
no código, script de CDN, script inline, `.dev.vars` fora do `.gitignore`, domínio `golpe.com` na allowlist,
`engine-strict` desligado, token falso num arquivo). Resultado: **11/11 detectadas** (após as correções R09 e R15).

## 2. Testes no navegador (N)

Executados com Edge headless num build com dados hostis, servido com o `_headers` aplicado.

| ID | Controle | Procedimento | Esperado | Resultado 11/12 |
|---|---|---|---|---|
| N01 | Cabeçalhos | abrir a vitrine e ver a resposta HTTP (DevTools → Network) | os 6 cabeçalhos presentes | ✅ 6/6 |
| N02 | CSP | carregar a vitrine com produtos; ver o console | nenhuma violação de CSP; fontes carregam | ✅ |
| N03 | XSS | produto com nome `<img src=x onerror=...>Goku` e categoria `<b>…</b>` | aparece como texto; nada executa | ✅ texto literal, nenhum script |
| N04 | Links de produto | inspecionar o "Ver anúncio" | só `p.link`, com `target="_blank" rel="noopener noreferrer"` | ✅ |
| N05 | Renderização | catálogo e "Mais vendidas" a partir do `produtos.json` | 2 cards; 1 destaque | ✅ |
| N06 | Funcionalidade | clicar nas setas do carrossel | rola (ou nada a rolar com 1 item) | ✅ |
| N07 | Trusted Types | no console: `el.innerHTML='<b>x</b>'`, `insertAdjacentHTML`, `<script>` inline | todos bloqueados | ✅ 3/3 bloqueados |
| N08 | CSP | script do próprio site tentando `eval` e `new Function` | bloqueados | ✅ |
| N09 | Allowlist na vitrine | trocar o link do rodapé por `https://mercadolivre.com.br.ofertas-golpe.com/loja` | link desativado (sem `href`) | ✅ |
| N10 | Clickjacking | outro site embutindo a vitrine num `<iframe>` | bloqueado por `frame-ancestors` | ✅ |
| N11 | Painel | digitar link de golpe e link curto `s.shopee.com.br` no campo de link | campo vermelho, motivo e **Salvar travado**; link correto destrava | ✅ (14/12: o desenho do painel foi removido; no Sveltia o aviso vem do `pattern` do `config.yml`, ver PA04) |

Também verificado: o visual da vitrine continua idêntico ao design (0 pixels diferentes em 360–1440 px), com a
CSP ativa.

### 2.1 Vitrine com dados (14/12)

Build gerado de dados hostis (HTML no nome, na descrição, no aviso e no nome de categoria) e servido com o `_headers`.

| ID | O que verifica | Resultado |
|---|---|---|
| V01 | nenhuma violação de CSP / Trusted Types com os dados | ✅ |
| V02 | nome da loja no título da aba, no lugar do [LOGO] e no rodapé, como texto | ✅ |
| V03 | copyright com o ano atual e o nome | ✅ |
| V04 | `<img onerror>`, `<script>`, `<b>` e `<i>` nos dados aparecem como texto; nada executa, nenhuma tag criada | ✅ |
| V05 | contato: cidade, e-mail, WhatsApp e @Instagram, uma linha cada; campo vazio some | ✅ |
| V06 | links do rodapé: "Mercado Livre — CONTA" e "Shopee", com `target=_blank` e `rel=noopener noreferrer` | ✅ |
| V07 | aviso e nome da conta oficial preenchidos | ✅ |
| V08 | abas: Todos + só categorias visíveis **com produto publicado**, na ordem do painel, com o ícone escolhido | ✅ |
| V09 | catálogo na ordem do painel, com o nome da categoria; produto oculto fora | ✅ |
| V10 | "Mais vendidas" só com destaques, na ordem | ✅ |
| V11 | clicar na aba filtra o catálogo (e leva até ele); Todos volta tudo | ✅ (14/12: a aba passou a levar à página da categoria, ver B14–B15) |
| V12 | nome da loja cabe na caixa do logo no celular | ✅ |

Sem dados (`public/index.html` aberto direto): **0 pixels diferentes** do design em 360, 390, 768, 1024 e 1440 px.

### 2.2 Carrossel, busca e páginas de categoria (14/12)

Edge headless. "D": prévia (`npm run dev`) sobre dados de teste com 8 produtos (6 destaques, 1 oculto, 1
"personalizado"), fotos reais e HTML no nome do produto, da loja e de categoria. "N": vitrine sem dados (design puro).
Cliques e teclas reais (eventos de mouse e teclado do navegador).

| ID | O que verifica | Resultado |
|---|---|---|
| B01 | carrossel: 6 destaques, 6 bolinhas, 3º card no meio (computador), em destaque | ✅ |
| B02 | seta → passa para o próximo e centraliza | ✅ |
| B03 | seta ← no 1º dá a volta para o último | ✅ |
| B04 | bolinha leva direto ao card | ✅ |
| B05 | teclado (→ com foco na lista) avança | ✅ |
| B06 | clicar num card do lado traz ele para o meio | ✅ |
| B07 | nome de produto com `<img onerror>` aparece como texto | ✅ |
| B08 | rolagem com o dedo: o card mais perto do meio vira o destaque quando para | ✅ |
| B09 | busca "goku" + Enter: muda de página (`?busca=goku`), sem carrossel, título "BUSCA: GOKU", 1 resultado, campo preenchido | ✅ |
| B10 | busca ignora acento e maiúscula ("DRAGON bál") | ✅ |
| B11 | busca pelo nome da categoria ("dragon ball") acha os produtos dela | ✅ |
| B12 | busca sem resultado ("naruto"): mostra o produto "personalizado" e "Mas fazemos personalizado:" | ✅ |
| B13 | "Ver catálogo completo" volta ao início com o carrossel | ✅ |
| B14 | abas: só categorias visíveis com produto publicado, cada uma com destino | ✅ |
| B15 | aba leva à página da categoria: título, aba acesa (`aria-current`), só os produtos dela, contagem | ✅ |
| B16 | busca com `<img onerror>` e `<script>` na URL: tudo como texto, nada criado | ✅ |
| B17 | categoria inválida na URL: "Nenhum produto", sem erro (achou o R20) | ✅ após correção |
| B18 | categoria oculta / sem produto publicado não lista nada | ✅ |
| B19 | busca de 500 caracteres cortada em 60 | ✅ |
| B20 | Enter com o campo vazio volta ao início | ✅ |
| B21 | celular: 1º card no meio; as setas não cobrem o card do meio | ✅ |
| B22 | celular: seta avança | ✅ |
| B23 | celular: página de busca sem resultado (tela conferida) | ✅ |
| B24 | sem dados: as abas do design ganham destino (`?categoria=anime`...) | ✅ |
| B25 | sem dados: carrossel do design com 10 cards e o 3º no meio | ✅ |
| B26 | sem dados: aba Anime mostra os 5 cards de Anime | ✅ |
| B27 | sem dados: busca filtra os cards do design; sem resultado e sem "personalizado" → aviso curto ("Não encontramos “naruto”.") + link; o bloco do WhatsApp vem abaixo (W17) | ✅ refeito 14/12 |
| B28 | nenhum erro de JS nem violação de CSP no console (os únicos 404 são `favicon.ico`, que o site não tem, e `data/*.json` no modo sem dados) | ✅ |

Visual sem dados, antes × depois: **0 pixels diferentes fora do carrossel** em 390, 768, 1024 e 1440 px. Em 360 px o
conteúdo abaixo do carrossel desce 0,3 px (de 727,69 para 775,98: só a parte fracionária muda) e o antialiasing difere;
nada mudou de fato. O carrossel mudou de propósito (pedido de 14/12, referência: print).

> **Refeito no 2.5:** busca e categorias passaram para `catalogo.html` e os cards de exemplo saíram do HTML. B01–B08 e B21–B22 (carrossel) rodaram de novo: 10/10 ✅. B09–B20 e B23–B27 valeram para a versão anterior e foram refeitos como C01–C12 e L08–L10.

### 2.3 Painel Sveltia (14/12)

O painel local (`npm run painel`, testes PA01–PA19 de antes) foi removido: o painel é o Sveltia CMS em `/admin`.

| ID | O que verifica | Resultado |
|---|---|---|
| PA01 | `/admin/` (via `npm run dev`) abre o Sveltia 5.7.6 em português, com a CSP do painel aplicada, sem violação de CSP | ✅ |
| PA02 | o navegador aceita o script com `integrity` (SRI confere; T17 confere com o arquivo do jsDelivr). Refeito em 14/12 com o jsDelivr: painel em português, sem violação de CSP; do unpkg só vieram `@sveltia/cms/package.json`, `@sveltia/cms@5.7.6/locales/pt-BR.json` e 3 arquivos do `transliterate@3.1.0` | ✅ |
| PA03 | `config.yml` válido no schema oficial da 5.7.6; o schema recusa chave errada (3 mutações detectadas). Refeito com o campo **Contato** (14/12): válido, e `pattern` com tipo errado nele é recusado | ✅ |
| PA04 | "Trabalhar com Repositório Local": editar loja, categoria e produto grava os JSON e o `npm run build` aceita | ⏳ manual (o seletor de pasta não roda no navegador automatizado) |
| PA05 | o seletor de categoria do produto lista as categorias do `categorias.json` | ⏳ manual, junto com o PA04 |
| PA06 | enviar foto JPG com GPS: vira `.webp` em `public/img/produtos/`, sem EXIF (`exiftool`) | ⏳ manual |
| PA07 | produção: login com GitHub pelo Worker; "Salvar" vira commit; build da Cloudflare passa | ⏳ pós-deploy |
| PA08 | produção: `curl -sI https://SEU-DOMINIO/admin/` com uma só CSP (a do painel) e `X-Robots-Tag: noindex`; Cloudflare Access pede login | ⏳ pós-deploy |

Observação: o antivírus desta máquina (Kaspersky) injeta scripts nas páginas abertas localmente
(`me.kis.v2.scr.kaspersky-labs.com`); os 404 vistos no PA01 vinham dele, não do site.

### 2.4 Busca sem resultado: bloco do WhatsApp (14/12)

> **Refeito no 2.5:** a busca passou para a página `catalogo.html` e o bloco ganhou classes novas (`.convite`). W01–W17 valeram para a versão anterior; o comportamento foi retestado em C04, C12, L08–L10.

Edge headless, mesmos dados de teste do 2.2, agora com `contato.whatsapp` = `5511912345678`. Mais duas
prévias: uma com número inválido no JSON (`5511912345678?text=golpe`, como se tivesse escapado do build) e a
vitrine sem dados.

| ID | O que verifica | Resultado |
|---|---|---|
| W01 | busca "naruto" (sem resultado): bloco visível com a mensagem exata | ✅ |
| W02 | botão "Falar no WhatsApp" com `https://wa.me/5511912345678?text=Ol%C3%A1!%20Procuro%3A%20naruto` | ✅ |
| W03 | `target="_blank"` e `rel="noopener noreferrer"`; o `links.js` (allowlist ML/Shopee) não desativou o botão | ✅ |
| W04 | ordem: aviso → produto "personalizado" → bloco | ✅ |
| W05 | computador: texto e botão na mesma linha; botão com 48 px de altura | ✅ |
| W06 | busca com resultado ("goku"): bloco escondido e botão sem `href` | ✅ |
| W07 | página inicial: bloco escondido | ✅ |
| W08 | categoria com produtos: bloco escondido | ✅ |
| W09 | categoria vazia: bloco escondido (é só para busca) e a lista vazia some | ✅ |
| W10 | termo `<img src=x onerror=alert(1)> & "aspas" #frag ?a=1+2% /../`: link só para `wa.me/<número>`, um único parâmetro `text`, sem `#`, texto idêntico ao buscado, nenhum elemento criado | ✅ |
| W11 | emoji no limite de 60 caracteres: corta por caractere e o link é montado (cobre o R24, visto ao escrever o código) | ✅ após correção |
| W12 | bytes inválidos na URL (`%ED%A0%80`): sem erro, link montado | ✅ |
| W13 | digitando + Enter: sem resultado mostra; voltou a ter resultado esconde; busca vazia volta ao início com o bloco escondido | ✅ |
| W14 | celular 360 px: botão na largura toda, abaixo do texto, 48 px, sem rolagem lateral (tela conferida) | ✅ |
| W15 | celular 390 px: idem | ✅ |
| W16 | número inválido no JSON: mensagem aparece, botão escondido e sem `href` | ✅ |
| W17 | sem dados: mensagem sem botão; lista vazia some | ✅ |
| W18 | nenhum erro de JS nem violação de CSP / Trusted Types no console | ✅ |

Os 28 testes do 2.2 rodaram de novo: 28/28. Visual antes × depois nas páginas em que o bloco não aparece (início
com e sem dados, busca "goku", categoria com dados, aba Anime sem dados), em 360, 390, 768, 1024 e 1440 px:
**25/25 idênticas, 0 pixels diferentes**. O `config.yml` novo abriu no Sveltia sem erro de configuração.

### 2.5 Listagem só do JSON, barra de navegação e páginas Catálogo, Sobre e Contato (14/12)

Edge headless sobre a prévia (`npm run dev`) com seis conjuntos de dados: completo (8 produtos, 1 oculto, com e
sem preço/descrição, HTML em nomes, contatos preenchidos), sem produtos, um produto, dois produtos, contatos
inválidos (`5511912345678?text=golpe`, `x?cc=vitima@golpe.com`, Instagram como link) e sem dados (design puro).
Cliques, toques e teclas reais. Resultado: **52/52**.

| ID | O que verifica | Resultado |
|---|---|---|
| L01 | inicial: um card por produto publicado (7), 6 destaques no carrossel, nenhum card de exemplo ("Personagem 01", "Foto do produto") | ✅ |
| L02 | sem preço ou sem descrição o elemento nem existe; nenhum elemento vazio; nada de "undefined", "NaN" ou "null"; preço em reais (R$ 1.234,50) | ✅ |
| L03 | numa fileira, os preços ficam alinhados no pé do card | ✅ |
| L04 | nome com `<img onerror>` aparece como texto | ✅ |
| L05 | 360, 390, 768 e 1440 px: com 1, 2 ou muitos produtos o card tem a mesma largura de antes e o mesmo número de colunas; sem rolagem lateral | ✅ 4/4 |
| L06 | um produto sem destaque: 1 card, "Mais vendidas" escondida | ✅ |
| L07 | dois produtos com destaque: carrossel com 2 | ✅ |
| L08 | sem produtos (inicial, catálogo e catálogo com busca): a grade some e aparece "Ainda não há produtos na vitrine" com o botão do WhatsApp (`target="_blank"`, `rel="noopener noreferrer"`) | ✅ 3/3 |
| L09 | sem produtos no celular: sem rolagem lateral (tela conferida) | ✅ |
| L10 | sem dados: nenhum card de exemplo; convite sem botão; só a aba "Todos"; sem carrossel | ✅ |
| M01 | em cada uma das 4 páginas, só o item dela fica aceso (com `aria-current="page"`); nenhum link `#` | ✅ 4/4 |
| M02 | os 4 itens levam a páginas que existem (200) | ✅ |
| M03 | clicando: Catálogo → Sobre → Contato → Início, cada um aceso na sua página | ✅ |
| M04 | celular 320, 360 e 390 px: os 4 itens cabem sem rolar (antes, "Contato" ficava cortado até 414 px: R25), com a altura de antes (43 px) | ✅ 3/3 |
| M05 | celular: tocar em "Contato" abre a página | ✅ |
| C01 | aba "Dragon Ball" na inicial → `catalogo.html?categoria=dragon-ball`: 2 produtos, aba e item "Catálogo" acesos, sem carrossel | ✅ |
| C02 | buscar "goku" dentro da categoria → `?categoria=dragon-ball&busca=goku`: 1 resultado, aba continua acesa | ✅ |
| C03 | com busca ativa, todas as abas levam a busca junto | ✅ |
| C04 | trocar para "Games" mantendo a busca: nada achado → aviso, produto personalizado e WhatsApp com "Olá! Procuro: goku" | ✅ |
| C05 | "Todos" tira só a categoria (`?busca=goku`) | ✅ |
| C06 | link compartilhado `?categoria=hq&busca=batman` abre filtrado | ✅ |
| C07 | apagar a busca e dar Enter mantém a categoria | ✅ |
| C08 | categoria inexistente, oculta, sem produto publicado, repetida ou com `"]<img onerror>`: ignorada e tirada da URL; nada criado | ✅ 5/5 |
| C09 | endereços antigos da inicial (`/?busca=`, `/?categoria=`) vão para o catálogo | ✅ |
| C10 | endereço curto `/catalogo?categoria=games` (como a Cloudflare serve) funciona na prévia | ✅ |
| C11 | buscar na página Sobre leva ao catálogo filtrado | ✅ |
| C12 | termo com HTML, `&`, `#`, `?` e `%`: texto puro; link do WhatsApp com 1 parâmetro; abas com o termo intacto | ✅ |
| S01 | Sobre: parágrafos do JSON, quebra de linha mantida, HTML como texto | ✅ |
| S02 | Sobre sem texto próprio usa a descrição da loja | ✅ |
| S03 | Contato: WhatsApp formatado (+55 11 91234-5678) com link `wa.me`; e-mail em `mailto:` (sem nova aba); Instagram; cidade | ✅ |
| S04 | Contato: botão "Falar no WhatsApp" com `target` e `rel` | ✅ |
| S05 | rodapé com os contatos do JSON | ✅ |
| S06 | Contato no celular (360 e 390 px): sem rolagem lateral (tela conferida) | ✅ 2/2 |
| S07 | contatos inválidos no JSON: nenhum vira link (só a cidade aparece) | ✅ |
| S08 | sem WhatsApp: sem botão, só os contatos que existem | ✅ |
| S09 | sem dados: "Os contatos da loja aparecem aqui em breve." | ✅ |
| Z01 | nenhum erro de JS, violação de CSP/Trusted Types ou 404 inesperado; **todo link externo na página tem `target="_blank"` e `rel="noopener noreferrer"`** | ✅ |

Visual, antes × depois com os mesmos dados (sem preço e descrição, que antes não apareciam), página inicial:
**fora da barra de navegação, 0 pixels diferentes em 360, 768, 1024 e 1440 px**; a barra mudou de propósito ("Início"
aceso; itens mais juntos no celular). Em 390 px, duas linhas do rodapé têm antialiasing diferente sem nenhuma mudança de
posição (medido: mesmas coordenadas). A causa é a regra nova que leva o rodapé ao pé da tela em página curta: a foto de
página inteira estica a janela até 2731 px para um conteúdo de 2730,81 px, e a sobra de 0,19 px desloca o rodapé.
Desligando a regra na foto, a página fica **idêntica**. Numa janela de verdade a página é mais alta que a tela e a regra
não age.

### Histórico: painel local (14/12, removido no mesmo dia)

Painel local (`npm run painel`) sobre uma cópia dos dados reais. Mantido como registro; o código foi removido.

| ID | O que verifica | Resultado |
|---|---|---|
| PL01 | Loja carrega o `loja.json` e mostra o quadro "o site não pode ser publicado até corrigir" | ✅ |
| PL02 | dado inválido: não salva, marca os campos em vermelho com o motivo, arquivo intacto | ✅ |
| PL03 | link de golpe na loja: campo vermelho e Salvar travado | ✅ |
| PL04 | Salvar grava o `loja.json` e mostra o nome no logo do painel | ✅ |
| PL05 | o quadro de pendências se atualiza depois de salvar | ✅ |
| PL06 | lista as categorias com quantos produtos usam cada uma | ✅ |
| PL07 | não deixa excluir categoria usada por produto | ✅ |
| PL08 | nova categoria: slug gerado do nome, ícone e ordem salvos | ✅ |
| PL09 | nome de categoria repetido recusado e marcado | ✅ |
| PL10 | renomear categoria mantém o slug | ✅ |
| PL11 | excluir categoria sem produto (confirmação + Salvar) | ✅ |
| PL12 | produto: seletor com as categorias reais; prévia do card acompanha | ✅ |
| PL13 | trocar categoria, destaque e ordem e salvar, mesmo com a imagem antiga pendente | ✅ |
| PL14 | nome de produto com U+202E recusado | ✅ |
| PL15 | Página inicial: "Categorias exibidas" reais; salva a visibilidade | ✅ |
| PL16 | duas abas: a segunda não sobrescreve o que a primeira salvou (409) | ✅ |
| PL17 | prévia da vitrine no painel mostra o que foi salvo | ✅ |
| PL18 | painel aberto como arquivo: avisa para rodar `npm run painel` e trava o Salvar | ✅ |
| PL19 | nenhum erro de script, aviso ou violação de CSP no console | ✅ |

## 3. Testes pós-deploy (P) — pendentes

Executar depois de publicar e de aplicar o [guia da Cloudflare](configuracao-cloudflare.md). Troque
`www.seudominio.com.br` pelo domínio real. Use o `curl` do Git Bash.

| ID | Controle | Comando / procedimento | Esperado |
|---|---|---|---|
| P01 | Always Use HTTPS | `curl -sI http://www.seudominio.com.br/` | `301`/`308` com `Location: https://…` |
| P02 | Cabeçalhos em produção | `curl -sI https://www.seudominio.com.br/` | os 6 cabeçalhos do `_headers` |
| P03 | TLS mínimo 1.2 | **controle antes:** `curl -sv --tls-max 1.1 https://tls-v1-1.badssl.com:1011/ -o /dev/null` precisa **funcionar** (senão o seu Windows já recusa TLS 1.1 e o teste não prova nada). Depois: `curl -sv --tls-max 1.1 https://www.seudominio.com.br/ -o /dev/null` e com `--tlsv1.2` | 1.1 falha no handshake; 1.2 funciona (se o 1.1 passar no Cloudflare Pages, registrar como limitação) |
| P04 | Rate limiting /admin | `for i in $(seq 30); do curl -s -o /dev/null -w "%{http_code}\n" https://www.seudominio.com.br/admin/; done \| sort \| uniq -c` | aparecem respostas `429` |
| P05 | Secret do Worker | na pasta do fork do sveltia-cms-auth: `npx wrangler secret list` (ou `--name NOME-DO-WORKER`) e painel do Worker | `GITHUB_CLIENT_SECRET` listado só pelo nome, tipo Secret |
| P06 | `ALLOWED_DOMAINS` | (a) conferir que o Worker publicado vem da versão atual do sveltia-cms-auth (posterior a 18/08/2026); (b) abrir `https://SEU-WORKER/auth?provider=github&site_id=golpe.example` e depois com `site_id=www.seudominio.com.br`; (c) iniciar o login a partir de **outra origem** (ex.: uma página local) passando `site_id=www.seudominio.com.br`; **repetir após um novo deploy** | (b) domínio estranho recusado, o seu segue para o GitHub; (c) o token **não** é entregue à outra origem. Limitação: (b) sozinho não prova nada, porque o `site_id` é enviado pelo cliente e pode ser forjado |
| P07 | Escopo `workflow` | GitHub App → Permissions; (OAuth) `curl -sI -H "Authorization: Bearer TOKEN" https://api.github.com/user \| grep -i x-oauth-scopes` | Workflows: No access / sem `workflow` nos escopos |
| P08 | Ruleset da `main` | **Nunca teste com force push na `main`:** se o ruleset não estiver ativo, isso apaga o histórico. (a) Conferir as regras ativas: Settings → Rules, ou `gh api repos/DONO/REPO/rules/branches/main`. (b) Teste prático num branch descartável coberto por um ruleset de teste igual (ex.: alvo `teste-ruleset`): `git commit --amend` nele, `git push --force origin teste-ruleset`, depois `git push origin --delete teste-ruleset` | (a) `deletion` e `non_fast_forward` listados na `main`; (b) os dois pushes recusados com `GH013: Repository rule violations` |
| P09 | Dependabot | Settings → Code security; aba Dependabot | alertas e security updates ligados; npm e Actions monitorados |
| P10 | Secret scanning | público: Settings → Code security → Secret scanning + Push protection; privado: `git config core.hooksPath` em cada clone | ligado / hook ativo (T06) |

## 4. Registro de achados e retestes

| # | Onde | Achado | Correção | Reteste |
|---|---|---|---|---|
| R01 | Conversão do design | CSS de impressão do editor de design se perdeu | bloco `@media print` nos dois CSS | ✅ presente (T07 não cobre; conferido no arquivo) |
| R02 | Refatoração | `.sec h2 + .help` mais específico que a classe nova mudaria `margin-top` | regra `.sec h2 + .help.sem-margem` | ✅ estilos computados idênticos em todos os elementos |
| R03 | Refatoração | estrelas do céu num `<path>` mudavam 1 tom de cor na borda | estrelas como `<rect>` individuais | ✅ 0 pixels diferentes em 8 larguras |
| R04 | Verificação | "carrossel não rola" | falso positivo: aba em segundo plano não anima | ✅ com a aba ativa, rolagem idêntica ao original |
| R05 | Painel | 5 campos editáveis no site e travados no editor de design | desvio aceito (defeito do runtime do editor) | — sem correção, registrado |
| R06 | Prebuild | allowlist do build sem a Shopee | hosts `shopee.com.br` e `www.shopee.com.br` | ✅ 13/13 casos |
| R07 | Allowlist | navegador aceitava subdomínios e links curtos que o build recusava | lista única em `validar-url.js` | ✅ 10/10 respostas iguais build × navegador |
| R08 | Hook gitleaks | hook não achava o executável instalado pelo winget | busca na pasta do pacote | ✅ token falso bloqueado; commit limpo passa |
| R09 | Teste T07 | não detectava `'unsafe-inline';` (grudado no `;`) | separar a CSP por espaço **e** `;` | ✅ 3/3 mutações detectadas |
| R10 | Teste N09 | falso negativo: cards adulterados eram substituídos pelos produtos | testar no link do rodapé | ✅ link de golpe desativado |
| R11 | Build real | `npm run build` bloqueado: imagens em `/images/...` | — (dado a corrigir, o controle funcionou) | ⏳ pendente: os dois produtos com `/images/...` saíram do `produtos.json` em 14/12 (ficou vazio); ao cadastrar pelo painel, as fotos já vão para `/img/produtos/` — conferir com o T12 |
| R12 | Ambiente de teste | navegadores de teste ficavam abertos e lotavam o disco | fechar via `Browser.close` | ✅ 0 processos após cada execução |
| R13 | Revisão do plano | P08 usava force push na `main` (destrutivo se o ruleset falhar) e a exclusão da `main` é recusada pelo GitHub mesmo sem ruleset (falso positivo) | P08 reescrito: conferência das regras + teste em branch descartável | ✅ revisado |
| R14 | Revisão do plano | T04 não olhava o `src/data/produtos.json` real e nenhum teste rodava o prebuild nos dados reais (bateria 11/11 com o build bloqueado) | `src/` incluído no T04; novo T12 | ✅ T04 cobre 3 links; T12 expõe o R11 |
| R15 | Revisão do plano | T07 não checava `X-Frame-Options` nem `https:` na CSP; T08 não pegava `innerHTML +=`; T09 não pegava script inline com `<` | checagens ampliadas | ✅ 4/4 novas mutações detectadas |
| R16 | Painel local, removido (T15 antigo) | corpo acima de 1 MB: o servidor cortava a conexão antes de responder, e o 413 nunca chegava | lê e descarta o excesso, responde 413 (corta só acima de 20 MB) | ✅ T15 |
| R17 | Painel local, removido | o erro antigo de imagem dos produtos impediria salvar qualquer outra mudança nos produtos (e o painel ainda não edita imagens) | bloqueia erro novo e erro em campo que o painel edita; os antigos só aparecem no quadro de pendências | ✅ PL13 |
| R18 | Teste T03 | "id repetido" virou falso negativo quando os testes passaram a rodar em fila (o id de referência já tinha sido usado) | o caso copia o id do 1º caso | ✅ 24/24 |
| R19 | Navegador | o Edge passou a avisar "Unrecognized feature: 'browsing-topics'" no `Permissions-Policy` (também na versão anterior às mudanças) | — | ⏳ registrado: tirar `browsing-topics=()` do `_headers` se o aviso incomodar (é inofensivo) |
| R20 | Busca (B17) | categoria inválida na URL (`?categoria="]<x>`) virava vazia e casava com a aba "Todos" (`data-filtro=""`): título "TODOS" | só procura a aba quando a categoria é válida | ✅ B17 |
| R21 | Prévia local (T15) | 405 a PUT/POST/DELETE sem ler o corpo: o Node fechava a conexão e o pedido seguinte (keep-alive) caía com ECONNRESET | descarta o corpo e responde com `Connection: close` | ✅ T15 24/24 |
| R22 | Rodapé | a cidade digitada direto no `index.html` ("Sao Paulo, SP") sumiria com os dados carregados, porque o rodapé vem do `loja.json` | valor copiado para `loja.json` → `cidade` | ✅ aparece no rodapé com dados (tela do B12) |
| R23 | Painel Sveltia | só o script principal tem SRI; os pedaços carregados depois (mesma versão fixa, do jsDelivr), a tradução e o `transliterate` (do unpkg) não têm | aceito: a CSP do `/admin` só permite esses scripts (jsDelivr e o caminho exato do `transliterate@3.1.0` no unpkg) e as versões fixas prendem as URLs | — aceito como limite |
| R27 | Painel Sveltia | com a CSP só com jsDelivr (pedida em 14/12), o Sveltia não carregou a tradução nem o `transliterate`, que ele sempre busca no unpkg: o painel abriu em inglês e com erro | liberados só `unpkg.com/@sveltia/` (connect-src) e `unpkg.com/@sindresorhus/transliterate@3.1.0/` (script-src); o T17 recusa o unpkg inteiro | ✅ painel em português, 0 violações |
| R24 | Busca (W11) | o corte em 60 caracteres contava metades de emoji: um emoji no limite ficava partido, e o `encodeURIComponent` do link do WhatsApp daria erro (`URIError`), sem botão | corta por caractere e descarta metade solta | ✅ W11, W12 |
| R25 | Barra de navegação (M04) | no celular, "Contato" ficava fora da tela até 414 px de largura: só aparecia rolando a barra de lado (já era assim no design) | itens mais juntos abaixo de 480 px, mesma altura (43 px) | ✅ M04 3/3 |
| R26 | Rodapé | os links de exemplo do rodapé tinham `href="#"` (do design) e ficariam sem ação sem os dados | sem `href` até os dados chegarem; o `loja.js` põe o link real ou esconde | ✅ T18, M01 |

## 5. Pendências

1. No painel (`npm run dev` → `/admin/` → Trabalhar com Repositório Local): em **Loja e categorias → Loja**,
   preencher o **nome da loja** (obrigatório), a conta e o link do Mercado Livre e os contatos. Em **Produtos**: cadastrar
   os produtos (o `produtos.json` está vazio desde 14/12; o site mostra o convite do WhatsApp no lugar da grade), com
   foto enviada pelo painel e o link do anúncio real (link provisório passa na allowlist e nenhum teste avisa), e marcar **um** produto como
   "Sugerir quando a busca não achar nada" (ex.: boneco personalizado). Em **Loja → Contato**, preencher o
   **WhatsApp**: só números, com DDI e DDD (ex.: `5511912345678`), e, se quiser, o e-mail e o Instagram. Escrever o
   texto da página **Sobre**. Depois, PA04–PA06 (conferir também que o grupo **Contato** abre e salva no painel).
2. Trocar `https://COLOQUE-O-WORKER-AQUI` pelo endereço do Worker de login em `public/admin/config.yml` (`base_url`) e em `public/_headers` (`connect-src` do `/admin/*`). O repositório já está no `config.yml`.
3. Criar o repositório no GitHub, aplicar o ruleset (`.github/rulesets/proteger-main.json`) e ligar o Dependabot.
4. Configurar a Cloudflare, o Worker e o Access do `/admin` ([guia](configuracao-cloudflare.md)) e executar P01–P10, PA07 e PA08.
5. Instalar o Node 22 na máquina de desenvolvimento (`engine-strict` recusa o 24).
