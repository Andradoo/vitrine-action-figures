(function () {
  'use strict';
  var validar = window.LinksSeguros && window.LinksSeguros.validarUrlMarketplace;

  function bloquear(a, motivo) {
    console.warn('[links] link bloqueado:', a.getAttribute('href'), '—', motivo);
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
    a.title = 'Link indisponível';
  }

  function proteger(a) {
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#') return;

    var destino;
    try { destino = new URL(href, location.href); } catch (e) { return bloquear(a, 'link inválido'); }
    var interno = destino.protocol === location.protocol && destino.origin === location.origin &&
      /^(https?|file):$/.test(destino.protocol);
    if (interno) return;

    if (!validar) return bloquear(a, 'validador não carregou');
    var r = validar(href);
    if (!r.ok) return bloquear(a, r.motivo);
    a.setAttribute('href', r.url);
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  }

  (window.LinksSeguros = window.LinksSeguros || {}).proteger = proteger;
  document.querySelectorAll('a[href]').forEach(proteger);
})();
