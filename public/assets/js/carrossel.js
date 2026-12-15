(function () {
  'use strict';

  var raiz = document.querySelector('.carrossel');
  var trilho = raiz && raiz.querySelector('.track');
  if (!raiz || !trilho) return;
  if (!(window.CSS && CSS.supports && CSS.supports('width', '1cqw'))) return;

  var pontos = document.querySelector('.carrossel-pontos');
  var calmo = window.matchMedia('(prefers-reduced-motion: reduce)');
  var cards = [];
  var atual = -1;
  var espera = 0;

  function centro(card) { return card.offsetLeft + card.offsetWidth / 2; }

  function marcar(i) {
    atual = i;
    cards.forEach(function (c, k) { c.classList.toggle('ativo', k === i); });
    if (!pontos) return;
    Array.prototype.forEach.call(pontos.children, function (p, k) {
      if (k === i) p.setAttribute('aria-current', 'true');
      else p.removeAttribute('aria-current');
    });
  }

  function irPara(i, suave) {
    var n = cards.length;
    if (!n || !trilho.clientWidth) return;
    i = ((i % n) + n) % n;
    trilho.scrollTo({ left: centro(cards[i]) - trilho.clientWidth / 2, behavior: suave && !calmo.matches ? 'smooth' : 'auto' });
    marcar(i);
  }

  function maisPerto() {
    var meio = trilho.scrollLeft + trilho.clientWidth / 2;
    var melhor = 0;
    cards.forEach(function (c, k) { if (Math.abs(centro(c) - meio) < Math.abs(centro(cards[melhor]) - meio)) melhor = k; });
    return melhor;
  }

  function nomeDo(card) {
    var n = card.querySelector('.cname');
    return n ? n.textContent.trim() : '';
  }

  function montar() {
    cards = Array.prototype.slice.call(trilho.querySelectorAll('.card'));
    if (pontos) {
      pontos.replaceChildren.apply(pontos, cards.map(function (c, k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ponto';
        b.setAttribute('aria-label', 'Mostrar ' + (nomeDo(c) || 'produto ' + (k + 1)));
        b.addEventListener('click', function () { irPara(k, true); });
        return b;
      }));
    }
    raiz.classList.add('pronto');
    var passo = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
    var cabem = Math.max(1, Math.floor(trilho.clientWidth / passo));
    irPara(Math.min(Math.floor(cabem / 2), Math.floor((cards.length - 1) / 2)), false);
  }

  raiz.addEventListener('click', function (e) {
    var seta = e.target.closest('[data-move]');
    if (seta) { irPara(atual + Number(seta.getAttribute('data-move')), true); return; }
    var card = e.target.closest('.card');
    if (card && !card.classList.contains('ativo') && !e.target.closest('a')) irPara(cards.indexOf(card), true);
  });

  trilho.addEventListener('keydown', function (e) {
    if (e.target !== trilho || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    irPara(atual + (e.key === 'ArrowRight' ? 1 : -1), true);
  });

  trilho.addEventListener('scroll', function () {
    clearTimeout(espera);
    espera = setTimeout(function () { var k = maisPerto(); if (k !== atual) marcar(k); }, 90);
  }, { passive: true });

  window.addEventListener('resize', function () { if (atual >= 0) irPara(atual, false); });

  new MutationObserver(montar).observe(trilho, { childList: true });
  montar();
})();
