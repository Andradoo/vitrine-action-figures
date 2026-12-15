(function () {
  'use strict';

  var V = window.Vitrine = window.Vitrine || {};

  V.pagina = document.body.getAttribute('data-pagina') || '';

  V.slugDe = function (t) {
    return String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  };

  V.MAX_BUSCA = 60;
  V.limparBusca = function (t) {
    if (t == null) return '';
    var s = String(t).replace(/\p{Cs}/gu, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, V.MAX_BUSCA).join('').trim();
  };

  var params = new URLSearchParams(location.search);
  var categoria = params.get('categoria');
  V.pedido = {
    busca: V.limparBusca(params.get('busca')),
    categoria: categoria !== null && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(categoria) && categoria.length <= 60 ? categoria : '',
    temCategoria: categoria !== null,
  };

  V.consultaCatalogo = function (filtros) {
    var q = new URLSearchParams();
    if (filtros && filtros.categoria) q.set('categoria', filtros.categoria);
    if (filtros && filtros.busca) q.set('busca', filtros.busca);
    var s = q.toString();
    return s ? '?' + s : '';
  };
  V.urlCatalogo = function (filtros) { return 'catalogo.html' + V.consultaCatalogo(filtros); };

  V.categoriasEmUso = function (d) {
    if (!d || !d.categorias || !d.produtos) return [];
    var usadas = {};
    d.produtos.forEach(function (p) {
      if (p && p.publicado !== false && typeof p.categoria === 'string') usadas[p.categoria] = true;
    });
    return d.categorias
      .filter(function (c) {
        return c && c.visivel === true && typeof c.slug === 'string' && Object.prototype.hasOwnProperty.call(usadas, c.slug);
      })
      .sort(function (a, b) { return (a.ordem - b.ordem) || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
  };

  V.categoriaValida = function (d) {
    var pedida = V.pedido.categoria;
    return pedida && V.categoriasEmUso(d).some(function (c) { return c.slug === pedida; }) ? pedida : '';
  };

  var NUMERO = /^[1-9][0-9]{7,14}$/;
  V.numeroWhatsapp = function (loja) {
    var c = loja && loja.contato;
    var n = c && typeof c.whatsapp === 'string' ? c.whatsapp : '';
    return NUMERO.test(n) ? n : '';
  };
  V.formatarWhatsapp = function (n) {
    var m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(n);
    return m ? '+55 ' + m[1] + ' ' + m[2] + '-' + m[3] : '+' + n;
  };
  V.linkWhatsapp = function (n, mensagem) {
    return 'https://wa.me/' + n + (mensagem ? '?text=' + encodeURIComponent(mensagem) : '');
  };
  V.botaoWhatsapp = function (a, loja, mensagem) {
    if (!a) return false;
    var n = V.numeroWhatsapp(loja);
    if (!n) { a.removeAttribute('href'); a.hidden = true; return false; }
    a.setAttribute('href', V.linkWhatsapp(n, mensagem));
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
    a.hidden = false;
    return true;
  };

  V.titulo = function (prefixo, loja) {
    var nome = loja && typeof loja.nome === 'string' ? loja.nome.trim() : '';
    var base = nome || 'Vitrine de action figures';
    document.title = prefixo ? prefixo + ' — ' + base : (nome ? nome + ' — Vitrine de action figures' : base);
  };
})();
