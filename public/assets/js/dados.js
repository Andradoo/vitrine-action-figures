(function () {
  'use strict';

  function carregar(nome) {
    return fetch('data/' + nome + '.json', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  var objeto = function (v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : null; };
  var lista = function (v) { return Array.isArray(v) ? v : null; };

  var V = window.Vitrine = window.Vitrine || {};
  V.dados = Promise.all([carregar('loja'), carregar('categorias'), carregar('produtos')])
    .then(function (r) { return { loja: objeto(r[0]), categorias: lista(r[1]), produtos: lista(r[2]) }; });
})();
