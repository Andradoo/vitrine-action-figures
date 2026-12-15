(function () {
  'use strict';

  var V = window.Vitrine = window.Vitrine || {};
  var noCatalogo = V.pagina === 'catalogo';

  function montar(d) {
    var lista = document.querySelector('.categorias-lista');
    if (!lista) return;

    var icones = {};
    lista.querySelectorAll('.tab[data-icone]').forEach(function (t) {
      var svg = t.querySelector('svg');
      if (svg) icones[t.getAttribute('data-icone')] = svg;
    });

    var atual = noCatalogo ? V.categoriaValida(d) : '';
    var busca = noCatalogo ? V.pedido.busca : '';

    function aba(rotulo, icone, slug) {
      var a = document.createElement('a');
      a.className = 'tab';
      var svg = icones[icone] || icones.estrela;
      if (svg) a.appendChild(svg.cloneNode(true));
      var span = document.createElement('span');
      span.textContent = String(rotulo);
      a.appendChild(span);
      a.setAttribute('href', V.urlCatalogo({ categoria: slug, busca: busca }));
      a.setAttribute('data-filtro', slug);
      var acesa = noCatalogo ? slug === atual : V.pagina === 'inicio' && !slug;
      if (acesa) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); }
      return a;
    }

    var categorias = V.categoriasEmUso(d);
    lista.replaceChildren.apply(lista, [aba('Todos', 'grade', '')].concat(
      categorias.map(function (c) { return aba(c.nome, c.icone, c.slug); })));
  }

  V.abasProntas = (V.produtosProntos || V.dados || Promise.resolve(null))
    .then(function (d) { montar(d); return d; })
    .catch(function () { return null; });
})();
