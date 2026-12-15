// Marketplace link allowlist, shared by the build (Node) and the browser.
(function (raiz) {
  'use strict';

  var HOSTS = {
    'mercadolivre.com.br': 'Mercado Livre',
    'www.mercadolivre.com.br': 'Mercado Livre',
    'produto.mercadolivre.com.br': 'Mercado Livre',
    'shopee.com.br': 'Shopee',
    'www.shopee.com.br': 'Shopee'
  };

  var LINK_CRU = /^https:\/\/(?:(?:(?:www|produto)\.)?mercadolivre\.com\.br|(?:www\.)?shopee\.com\.br)(?:[\/?#]|$)/;

  var TAMANHO_MAXIMO = 2048;

  function validarUrlMarketplace(texto) {
    if (typeof texto !== 'string' || !texto.trim()) return { ok: false, motivo: 'Informe o link.' };
    var bruto = texto.trim();
    if (bruto.length > TAMANHO_MAXIMO) return { ok: false, motivo: 'Link longo demais.' };

    var url;
    try {
      url = new URL(bruto);
    } catch (e) {
      return { ok: false, motivo: 'Não é um link válido.' };
    }
    if (url.protocol !== 'https:') return { ok: false, motivo: 'Só são aceitos links HTTPS.' };
    if (url.username || url.password) return { ok: false, motivo: 'Link com usuário ou senha não é aceito.' };
    if (url.port) return { ok: false, motivo: 'Link com porta não é aceito.' };
    if (!Object.prototype.hasOwnProperty.call(HOSTS, url.hostname)) {
      return { ok: false, motivo: 'Domínio não autorizado: ' + url.hostname };
    }
    if (!LINK_CRU.test(bruto)) {
      return { ok: false, motivo: 'Use o link completo, começando com https://, em minúsculas e sem porta.' };
    }
    return { ok: true, url: url.href, marketplace: HOSTS[url.hostname] };
  }

  var api = {
    HOSTS_PERMITIDOS: Object.keys(HOSTS),
    LINK_CRU: LINK_CRU,
    validarUrlMarketplace: validarUrlMarketplace
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.LinksSeguros = api;
})(typeof window !== 'undefined' ? window : globalThis);
