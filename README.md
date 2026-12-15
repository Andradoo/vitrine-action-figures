Site  + web security lab

A static showcase site for an action figure store. Each product links to its official Mercado Livre listing. The site has no checkout, no customer login and no database.

My main focus is mobile security. I built this project to practice two other things: orchestrating AI agents to build a real site, and hardening it and attacking it myself to see which defenses hold.

## How it was built

I didn't write the site by hand. I orchestrated AI agents (Claude) to plan the scope, design the layout, write the code and research the security controls. I reviewed each decision and kept final say on what shipped.

## Stack

| Layer | Choice |
| --- | --- |
| Frontend | Plain HTML, CSS and JavaScript, no framework and no build step |
| Content | `produtos.json` (products, prices, specs, Mercado Livre links) |
| Fonts and assets | Self-hosted (Silkscreen, OFL licensed); local WebP images, no SVG uploads |
| Hosting | Cloudflare Pages (Free plan) |
| Domain | `.com.br` at Registro.br, DNS on Cloudflare with DNSSEC |
| Admin panel (planned) | Sveltia CMS at `/admin`, GitHub OAuth through a Cloudflare Worker (Sveltia CMS Authenticator), protected by Cloudflare Access |
| Repository | GitHub, with Dependabot, secret scanning and a ruleset on `main` |

## Threat model

The main threat is someone swapping a Mercado Livre link for a scam page. On a static site, whoever controls the accounts that publish it controls the whole site. So most of the controls protect the accounts and the path to deploy, and the rest protect the visitor's browser.

## Security controls

- **Accounts:** 2FA with an authenticator app or passkey on GitHub, Cloudflare, Registro.br, Mercado Livre and email. No shared logins.
- **Link validation:** every product link must be `https://` and its host must be on an exact Mercado Livre allowlist. This blocks `javascript:`, lookalike domains, `user@host` tricks and URL shorteners.
- **No HTML from data:** product text is rendered with `textContent` only. No `innerHTML`, no `eval`.
- **HTTP security headers** (`_headers`): strict Content Security Policy (`script-src 'self'`, `frame-ancestors 'none'`, `form-action 'none'`), HSTS, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy and Cross-Origin-Opener-Policy.
- **Outbound links:** `target="_blank" rel="noopener noreferrer"` to prevent tabnabbing.
- **Cloudflare:** SSL Full (strict), Always Use HTTPS, minimum TLS 1.2, and rate limiting on `/admin`.
- **Supply chain:** no third-party scripts at runtime. Any dependency is pinned with a lockfile.
- **Secrets:** nothing secret in the frontend. The only secret (the OAuth client secret) lives encrypted in the Worker.
- **Privacy (LGPD):** no forms, no tracking cookies, no personal data collected from visitors.

## Security testing

I test my own deployment against a written plan. The scope is only my domain, my `pages.dev` project and its previews, and my Worker. No load or DoS testing.

| Area | What I try |
| --- | --- |
| XSS | Script and event-handler payloads in product fields; CSP violation checks in the console |
| Malicious links | `javascript:` URLs, lookalike domains, `user@host`, shorteners |
| Access control | Reaching `/admin` on the custom domain, `pages.dev` and preview URLs |
| OAuth | Starting a login from a domain not on the allowlist |
| Exposed files | `.git`, `.env`, source maps, config files |
| Headers and TLS | `curl`, MDN HTTP Observatory, SSL Labs |
| Uploads | SVG with script, HTML renamed to `.jpg`, EXIF/GPS metadata |
| Secrets and dependencies | gitleaks over the full history, `npm audit`, lockfile review |

Tools: browser DevTools, curl, OWASP ZAP (baseline scan), MDN HTTP Observatory, SSL Labs, gitleaks, dig/DNSViz, exiftool.

## Status

Work in progress. The `/admin` panel is not deployed yet.
