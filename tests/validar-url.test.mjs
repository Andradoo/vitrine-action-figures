import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { validarUrlMarketplace: validar, HOSTS_PERMITIDOS } = createRequire(import.meta.url)('../public/assets/js/validar-url.js');

test('a allowlist tem exatamente os 5 hosts', () => {
  assert.deepEqual([...HOSTS_PERMITIDOS].sort(), [
    'mercadolivre.com.br', 'produto.mercadolivre.com.br', 'shopee.com.br', 'www.mercadolivre.com.br', 'www.shopee.com.br',
  ]);
});

test('aceita links HTTPS completos do Mercado Livre e da Shopee', () => {
  for (const [link, mk] of [
    ['https://produto.mercadolivre.com.br/MLB-123456-goku', 'Mercado Livre'],
    ['https://www.mercadolivre.com.br/loja/minha-loja', 'Mercado Livre'],
    ['https://mercadolivre.com.br', 'Mercado Livre'],
    ['https://shopee.com.br/Goku-i.123.456', 'Shopee'],
    ['https://www.shopee.com.br/product/123/456', 'Shopee'],
    ['  https://shopee.com.br/x  ', 'Shopee'],
  ]) {
    const r = validar(link);
    assert.equal(r.ok, true, link);
    assert.equal(r.marketplace, mk, link);
  }
});

test('recusa golpes, links curtos e hosts fora da lista', () => {
  for (const link of [
    'http://produto.mercadolivre.com.br/MLB-1',
    'https://mercadolivre.com.br.golpe.com/x',
    'https://golpemercadolivre.com.br/x',
    'https://lista.mercadolivre.com.br/x',
    'https://mercadolivre.com.br@golpe.com/x',
    'https://usuario:senha@shopee.com.br/x',
    'https://golpe.com/?r=https://shopee.com.br',
    'https://golpe.com/#shopee.com.br',
    'https://shopee.com.br\\@golpe.com',
    'HTTPS://SHOPEE.COM.BR/x',
    'https://shopee.com.br:8443/x',
    'https://shopee.com.br./x',
    'https://mercadolívre.com.br/x',
    'https://mercadolivre.com/sec/1a2b3c',
    'https://s.shopee.com.br/AbC123',
    'https://shp.ee/abc123',
    'javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    '//golpe.com/x',
    '/pagina-local',
    '#',
    '',
    '   ',
    null,
    'https://shopee.com.br/' + 'a'.repeat(2100),
  ]) {
    assert.equal(validar(link).ok, false, String(link));
  }
});
