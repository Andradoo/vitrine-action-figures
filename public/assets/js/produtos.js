// Data from JSON is rendered only with textContent/setAttribute: the CSP enforces Trusted Types (no innerHTML).
(function () {
  'use strict';

  var V = window.Vitrine;
  if (!V || !V.dados) return;

  var IMAGEM = /^\/img\/produtos\/[a-z0-9][a-z0-9._~-]*\.(?:webp|jpe?g|png)$/;
  var reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function texto(v) { return typeof v === 'string' ? v.trim() : ''; }

  function el(tag, classe, conteudo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (conteudo !== undefined) e.textContent = conteudo;
    return e;
  }

  function card(p, nomeCategoria, posicao) {
    var foto = el('div', 'foto');
    if (typeof p.imagem === 'string' && IMAGEM.test(p.imagem)) {
      var img = document.createElement('img');
      img.setAttribute('src', p.imagem);
      img.setAttribute('alt', texto(p.nome));
      img.loading = 'lazy';
      img.decoding = 'async';
      foto.appendChild(img);
    }

    var topo = foto;
    if (posicao) {
      topo = el('div', 'card-foto');
      topo.append(foto, el('span', 'rank px', '#' + posicao));
    }

    var info = el('div', 'cinfo');
    if (nomeCategoria) info.appendChild(el('span', 'cat', nomeCategoria));
    info.appendChild(el('h3', 'cname', texto(p.nome)));
    var descricao = texto(p.descricao);
    if (descricao) info.appendChild(el('p', 'cdesc', descricao));
    if (typeof p.preco === 'number' && isFinite(p.preco) && p.preco > 0) info.appendChild(el('p', 'cpreco', reais.format(p.preco)));

    var cin = el('div', 'cin');
    cin.append(topo, info);
    if (texto(p.link)) {
      var link = el('a', 'btn', 'Ver anúncio');
      link.setAttribute('href', p.link);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      if (window.LinksSeguros && window.LinksSeguros.proteger) window.LinksSeguros.proteger(link);
      else link.removeAttribute('href');
      cin.appendChild(link);
    }

    var artigo = el('article', 'card');
    artigo.setAttribute('data-categoria', typeof p.categoria === 'string' ? p.categoria : '');
    if (p.personalizado === true) artigo.setAttribute('data-personalizado', '');
    artigo.appendChild(cin);
    return artigo;
  }

  function ordem(p) { return typeof p.ordem === 'number' ? p.ordem : 1e9; }

  function montar(d) {
    var nomes = {};
    (d.categorias || []).forEach(function (c) {
      if (c && typeof c.slug === 'string') nomes[c.slug] = texto(c.nome);
    });
    var nomeDe = function (p) { return Object.prototype.hasOwnProperty.call(nomes, p.categoria) ? nomes[p.categoria] : ''; };

    var produtos = (d.produtos || [])
      .filter(function (p) { return p && p.publicado !== false && texto(p.nome); })
      .map(function (p, i) { return { p: p, i: i }; })
      .sort(function (a, b) { return (ordem(a.p) - ordem(b.p)) || (a.i - b.i); })
      .map(function (x) { return x.p; });

    var grade = document.querySelector('.catalogo-grade');
    if (grade) {
      grade.replaceChildren.apply(grade, produtos.map(function (p) { return card(p, nomeDe(p)); }));
      grade.hidden = !produtos.length;
    }
    var vazio = document.querySelector('.sem-produtos');
    if (vazio) {
      vazio.hidden = produtos.length > 0;
      V.botaoWhatsapp(vazio.querySelector('.convite-whatsapp'), produtos.length ? null : d.loja,
        'Olá! Vim pela vitrine e quero saber das figures disponíveis.');
    }

    var trilho = document.querySelector('.track');
    var secao = trilho && trilho.closest('section');
    var destaques = produtos.filter(function (p) { return p.destaque === true; });
    if (secao && !(V.pedido.busca || V.pedido.temCategoria)) secao.hidden = !destaques.length;
    if (trilho) trilho.replaceChildren.apply(trilho, destaques.map(function (p, i) { return card(p, nomeDe(p), i + 1); }));
    return d;
  }

  V.produtosProntos = V.dados.then(montar).catch(function () { return null; });
})();
