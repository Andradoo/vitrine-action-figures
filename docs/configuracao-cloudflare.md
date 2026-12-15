# Configuração de segurança na Cloudflare e no Worker de login

Passo a passo dos itens que não ficam no código: zona da Cloudflare (HTTPS, TLS, rate limiting) e o
Worker de OAuth do painel. Baseado na documentação oficial consultada em 11/12/2026 (fontes em cada seção).
Depois de configurar, execute os testes P01–P07 (Cloudflare e Worker) do [plano de testes](plano-de-testes.md).

> **Se o site ficar no Cloudflare Pages:** as configurações e regras da zona valem só para o **seu domínio**.
> O endereço `<projeto>.pages.dev` continua público e sem elas — redirecione-o (Bulk Redirects) ou proteja-o
> com Cloudflare Access, conforme a documentação do Pages.

## 1. Zona: Always Use HTTPS, TLS 1.2 e rate limiting no /admin

### 1.1 Always Use HTTPS
- **Painel:** SSL/TLS → Overview: confirme que o modo **não** está em *Off* (senão a opção nem aparece).
  Depois SSL/TLS → **Edge Certificates** → ligue **Always Use HTTPS**. Disponível no plano Free.
- **API:** `PATCH https://api.cloudflare.com/client/v4/zones/{zone_id}/settings/always_use_https` com `{"value":"on"}`.
- Não configure redirect HTTP→HTTPS também na origem (risco de loop).
- Fonte: <https://developers.cloudflare.com/ssl/edge-certificates/additional-options/always-use-https/>

### 1.2 TLS mínimo 1.2
- **Painel:** SSL/TLS → **Edge Certificates** → **Minimum TLS Version** → **TLS 1.2**.
- **API:** `PATCH .../zones/{zone_id}/settings/min_tls_version` com `{"value":"1.2"}`.
- **Atenção:** a documentação diz que *não é possível configurar a versão mínima de TLS para hostnames do
  Cloudflare Pages*. Se o site ficar no Pages, confirme com o teste P03 — se o TLS 1.1 ainda passar, registre
  como limitação da plataforma.
- Fonte: <https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls/>

### 1.3 Rate limiting no /admin
- **Painel:** Security → **Security rules** → Create rule → **Rate limiting rules**:
  - expressão: `(http.request.uri.path eq "/admin" or starts_with(http.request.uri.path, "/admin/"))`
    (pega `/admin` e tudo abaixo, sem pegar `/administrator`);
  - características: **IP**; requisições: **20** a cada **10 s**; ação: **Block** por **10 s**.
- **Limites do plano Free** (tabela oficial): **1 regra** por zona, período e bloqueio só de **10 s**, campos só
  *Path* e *Verified Bot*, contagem por IP (+ data center). A documentação não confirma se `starts_with` é aceito
  no Free — se o painel recusar, use `http.request.uri.path contains "/admin"`.
- **Via API**, nunca use `PUT` no entrypoint (ele **apaga** as regras que não forem reenviadas): faça `GET
  .../rulesets/phases/http_ratelimit/entrypoint` e depois `POST .../rulesets/{id}/rules` com o corpo abaixo.
  Se o GET der 404, use `POST .../zones/{zone_id}/rulesets` com o envelope
  `{"name":"default","kind":"zone","phase":"http_ratelimit","rules":[ <corpo abaixo> ]}`. Corpo da regra:
  ```json
  {
    "description": "Rate limit /admin",
    "expression": "(http.request.uri.path eq \"/admin\" or starts_with(http.request.uri.path, \"/admin/\"))",
    "action": "block",
    "ratelimit": { "characteristics": ["cf.colo.id", "ip.src"], "period": 10, "requests_per_period": 20, "mitigation_timeout": 10 }
  }
  ```
- **A regra já vale:** o painel (Sveltia CMS, `public/admin/`) é publicado em `/admin`. O `public/_headers` dá a
  ele uma CSP própria (sem Trusted Types, que o Sveltia não suporta) e `X-Robots-Tag: noindex`; teste com
  `curl -sI https://seu-dominio/admin/` e confira que só há **uma** `Content-Security-Policy`, a que libera
  `https://cdn.jsdelivr.net` e o endereço do Worker (o mesmo do `base_url` em `public/admin/config.yml`). Proteja também o `/admin` com **Cloudflare Access** (só o seu e-mail). Ela **não cobre o Worker de login** (rotas `/auth`, `/callback`,
  `/oauth/*`), nem em outro hostname nem no mesmo — e no Free só existe 1 regra, então não há como protegê-lo
  com rate limiting. Também **não substitui** autenticação: a janela é curta e a contagem tem atraso de segundos.
- Fontes: <https://developers.cloudflare.com/waf/rate-limiting-rules/>,
  <https://developers.cloudflare.com/waf/rate-limiting-rules/create-api/>,
  <https://developers.cloudflare.com/waf/rate-limiting-rules/create-zone-dashboard/>

### 1.4 Token de API (se for usar a API)
Token de usuário "Start from scratch", restrito **só à sua zona**, com **Zone → Zone Settings → Edit** e
**Zone → Zone WAF → Edit**. Dê validade curta (ex.: 7 dias) e revogue depois.
Fonte: <https://developers.cloudflare.com/fundamentals/api/reference/permissions/>

## 2. Worker de login do painel (sveltia-cms-auth)

O checklist corresponde ao **[sveltia/sveltia-cms-auth](https://github.com/sveltia/sveltia-cms-auth)** — o único
Worker que usa `GITHUB_CLIENT_SECRET`, `ALLOWED_DOMAINS` e controle do escopo `workflow`.
Use a versão **atual** do repositório: forks anteriores a 18/08/2026 (ex.: `trietng/cms-auth`) checam o domínio só
pelo `site_id` que o próprio cliente envia, o que um site malicioso consegue forjar.

### 2.1 `GITHUB_CLIENT_SECRET` criptografado
```sh
npx wrangler secret put GITHUB_CLIENT_SECRET   # pede o valor; fica criptografado
npx wrangler secret put GITHUB_CLIENT_ID       # recomendado também
npx wrangler secret list                       # deve listar os nomes, nunca os valores
```
Ou no painel: Workers & Pages → (worker) → Settings → **Variables and Secrets** → Add → tipo **Secret**.
**Nunca** em `[vars]` do `wrangler.toml` (texto puro, vai para o Git). Para testes locais, use `.dev.vars`
(já está no `.gitignore`).
Fontes: <https://developers.cloudflare.com/workers/configuration/secrets/>,
<https://developers.cloudflare.com/workers/configuration/environment-variables/>

### 2.2 `ALLOWED_DOMAINS` só com o seu domínio
- Valor: **só o hostname exato**, sem `https://` e sem porta — ex.: `www.seudominio.com.br`
  (acrescente `seudominio.com.br` só se o `/admin` também abrir no domínio sem `www`).
  Nada de `*`, `*.dominio`, `localhost` ou `cms.netlify.com` em produção.
- **Vazio = sem proteção:** se a variável não existir, o Worker pula as três checagens (pedido de login, origem
  que recebe o token e renovação) e **qualquer site** consegue usar o seu Worker e receber o token.
- **Armadilha:** por padrão, variável de texto criada pelo painel é **sobrescrita/apagada no próximo
  `wrangler deploy`** (inclusive no deploy automático do Workers Builds), a menos que o `wrangler.toml` tenha
  `keep_vars = true`. Prefira declarar no `wrangler.toml` do seu fork, que fica versionado:
  ```toml
  [vars]
  ALLOWED_DOMAINS = "www.seudominio.com.br"
  ```
- Fonte: README e `src/index.js` do sveltia-cms-auth; <https://developers.cloudflare.com/workers/wrangler/configuration/>

### 2.3 Escopo `workflow` desligado
O escopo `workflow` deixa o token **criar e alterar GitHub Actions** em todo repositório onde o usuário pode
escrever — e workflows leem os segredos do repositório (ex.: token de deploy). O CMS salva conteúdo sem ele.
- **GitHub App** (modo atual do sveltia-cms-auth): nas permissões da App, **Workflows: No access**; Contents:
  Read and write; Metadata: Read-only; Pull requests: Read and write. Instale em **Only select repositories**.
- **OAuth App** (modo antigo): **não** crie a variável `GITHUB_ALLOW_WORKFLOW_SCOPE` (só o texto exato `true`
  liga o escopo) e não coloque `workflow` no `auth_scope` do CMS.
- Fontes: <https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps>,
  <https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app>
