# Painel da loja (Sveltia CMS)

O painel é o [Sveltia CMS](https://sveltiacms.app), servido em `/admin` (arquivos em `public/admin/`).
Ele edita os dados do site em `src/data/` e as fotos em `public/img/produtos/`. Cada "Salvar" vira um
commit no GitHub; a Cloudflare refaz o site, e o build valida tudo de novo antes de publicar.

| No painel | Arquivo | O que muda no site |
|---|---|---|
| Produtos | `src/data/produtos.json` | cards da inicial e do catálogo (um por produto; descrição e preço aparecem só se preenchidos), carrossel "Mais vendidas" (destaque), categoria, link, foto, ordem, publicado, sugestão da busca |
| Loja e categorias → Loja | `src/data/loja.json` | nome (topo, rodapé, título da aba), descrição (rodapé), texto da página **Sobre**, **Contato** (WhatsApp, e-mail e Instagram: página Contato, rodapé e botões "Falar no WhatsApp"), cidade, links do Mercado Livre e da Shopee, aviso e conta oficial |
| Loja e categorias → Categorias | `src/data/categorias.json` | abas do topo (nome, ícone, ordem, mostrar no site) |

## Páginas do site

| Página | Endereço | O que mostra |
|---|---|---|
| Início | `/` | "Mais vendidas" (produtos com destaque) e todos os produtos |
| Catálogo | `/catalogo.html` | todos os produtos, com filtro por categoria e busca juntos: `?categoria=dragon-ball&busca=goku` (dá para compartilhar o link) |
| Sobre | `/sobre.html` | o texto "Sobre" da loja (sem ele, a descrição do rodapé) |
| Contato | `/contato.html` | WhatsApp, e-mail, Instagram e cidade, só os preenchidos, e o botão "Falar no WhatsApp" |

As quatro páginas têm o mesmo topo e rodapé. Se mudar um deles à mão, mude nas quatro: o teste T18 avisa se ficarem diferentes.
Na Cloudflare os endereços ficam sem `.html` (`/catalogo`, `/sobre`, `/contato`); a prévia (`npm run dev`) aceita os dois.
Sem nenhum produto publicado, a inicial e o catálogo mostram "Ainda não há produtos na vitrine" e o botão do WhatsApp no lugar da grade.

## Antes de usar no site publicado (uma vez)

O repositório já está configurado: `Andradoo/Security-Web-Site-`, branch `main`. Falta só o **endereço do Worker
de login** (sveltia-cms-auth), que aparece como `https://COLOQUE-O-WORKER-AQUI` em **dois lugares**:

1. Crie o Worker conforme [configuracao-cloudflare.md](configuracao-cloudflare.md) e copie o endereço dele
   (ex.: `https://sveltia-cms-auth.seu-usuario.workers.dev`, sem barra no fim).
2. Troque `https://COLOQUE-O-WORKER-AQUI` por esse endereço:
   - em `public/admin/config.yml`, no `base_url:` (o painel abre o login por ele);
   - em `public/_headers`, no `connect-src` do bloco `/admin/*` (a CSP do painel libera a conversa com ele).
   O teste T17 confere que o `connect-src` tem um Worker; os dois endereços precisam ser o mesmo.
3. Configure o Cloudflare Access do `/admin` conforme o mesmo guia.
4. Abra `https://seu-dominio/admin/` → **Entrar com GitHub**.

## Usar no seu computador (sem login, sem commit)

1. `npm run dev` → site em <http://127.0.0.1:4321/>, painel em <http://127.0.0.1:4321/admin/>.
2. No painel: **Trabalhar com Repositório Local** e escolha a pasta do projeto. Funciona no Chrome e no Edge.
3. O que salvar vai direto para os arquivos. Confira no site (recarregue a página) e publique com
   `git add src/data public/img && git commit && git push`.

A prévia (`npm run dev`) mostra os problemas que impedem o build, mas exibe o site assim mesmo.
Se a porta estiver ocupada: `PORTA=5000 npm run dev`.

## Busca e "boneco personalizado"

- O campo **Buscar** do topo leva ao catálogo filtrado (`catalogo.html?busca=goku`): procura no nome do produto e da
  categoria, sem diferença de acento ou maiúscula. Buscando de dentro de uma categoria, a categoria continua.
- Se não achar nada, aparece o bloco **"Não encontrou o que procurava? Fale com a gente, podemos conseguir ou
  personalizar a sua figure."** com o botão **Falar no WhatsApp**. O botão abre a conversa em outra aba, já com
  o texto "Olá! Procuro: <o que a pessoa buscou>".
  - O número vem de **Loja e categorias → Loja → Contato → WhatsApp**. Use só números: DDI + DDD + número,
    sem `+`, espaço ou hífen (ex.: `5511912345678`). O site mostra formatado (+55 11 91234-5678) no rodapé e no Contato.
  - Com o campo vazio, a mensagem aparece sem o botão.
- Acima do bloco aparece o produto marcado com **Sugerir quando a busca não achar nada**. Marque em **um**
  produto: por exemplo, um anúncio de boneco personalizado. Sem nenhum marcado, aparecem só o aviso e o bloco.
- As abas de categoria levam ao catálogo filtrado (`catalogo.html?categoria=dragon-ball`); **Todos** tira o filtro de
  categoria. Categoria que não existe (ou sem produto publicado) no endereço é ignorada e sai da URL.

## Regras (o build recusa o que não passar)

- Link do produto: no painel, só `https` do Mercado Livre (`mercadolivre.com.br`, com ou sem `www.`/`produto.`), sem
  usuário, senha, porta ou link curto; o painel avisa ao digitar. O build ainda aceita links da Shopee (no rodapé e
  em produtos editados direto no JSON).
- Foto do produto: só `.webp`, `.jpg`, `.jpeg` ou `.png` em `/img/produtos/`; SVG é recusado.
- Foto: JPG, PNG ou WebP, até 5 MB. Ela vira WebP no envio, o que também apaga os metadados (EXIF/GPS). SVG e link externo não são aceitos.
- Texto com caractere invisível é recusado: inversão de texto (U+202E) ou espaço de largura zero, que servem para criar uma conta "parecida".
- O identificador de uma categoria não deve mudar depois de criado: os produtos o usam. Se um produto ficar
  apontando para uma categoria que não existe, o build falha e diz qual.
- A aba de uma categoria só aparece quando ela está em "Mostrar no site" **e** tem produto publicado.
- Produto com "Publicado no site" desligado não vai para o site.
- Só um produto pode ser a sugestão da busca sem resultado.
- Contato (os três viram link, então o formato é fechado):
  - WhatsApp: só dígitos, de 8 a 15, sem 0 no começo. O link sempre vai para `https://wa.me/<número>` e nada além disso.
  - E-mail: só letras, números, `.`, `_`, `+` e `-` antes do @ (nada de `?cc=` escondido no `mailto:`).
  - Instagram: só o usuário (ex.: `@sualoja`); o link é sempre `https://www.instagram.com/<usuário>/`.
  - WhatsApp, e-mail e Instagram ficavam soltos no `loja.json`; agora ficam dentro de `contato`. Se sobrar um no lugar
    antigo, o build recusa e diz para onde ele foi.

## Segurança do painel

- **Versão fixa com SRI:** `public/admin/index.html` carrega a versão 5.7.6 do **jsDelivr** com `integrity`. Se o
  arquivo mudar lá, o navegador recusa e o painel não abre. Para atualizar: `npm run sveltia:atualizar` (troca versão
  e hash juntos), confira o painel e faça o commit.
  - Limite: os pedaços que o Sveltia carrega depois (mesma versão, do jsDelivr) não têm SRI.
- **CSP própria no `/admin`** (`public/_headers`): o Sveltia não funciona com Trusted Types, então o `/admin`
  troca a CSP do site por uma que libera só o necessário: jsDelivr (script, estilo, fonte), api.github.com,
  githubstatus e o Worker de login. Continuam proibidos script inline, `eval`, iframe de outro site e envio de
  formulário.
  - Mesmo carregado do jsDelivr, o Sveltia busca no **unpkg** a tradução em português, a checagem de versão nova e
    a biblioteca que tira acentos dos nomes de arquivo (`transliterate`). Sem isso o painel abre em inglês e o
    `transliterate` falha. A CSP libera só esses caminhos: `unpkg.com/@sveltia/` (leitura) e
    `unpkg.com/@sindresorhus/transliterate@3.1.0/` (script), nunca o unpkg inteiro (o T17 recusa).
- **Quem pode editar:** só quem tem permissão de escrita no repositório do GitHub. Na frente disso ficam o Cloudflare
  Access no `/admin` e o rate limiting (guia da Cloudflare).
- **O build é a barreira final:** mesmo que alguém grave um link de golpe pelo painel, o build da Cloudflare falha
  e o site não muda.

Testes: T09, T15 e T17 (`npm run test:seguranca`) e PA01–PA08 em [plano-de-testes.md](plano-de-testes.md).
