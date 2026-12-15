(function () {
  'use strict';

  var V = window.Vitrine;
  var TITULOS = { catalogo: 'Catálogo', sobre: 'Sobre', contato: 'Contato' };
  var EMAIL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;
  var INSTAGRAM = /^[A-Za-z0-9._]{1,30}$/;

  function texto(v) { return typeof v === 'string' ? v.trim() : ''; }
  function definir(el, valor) { if (el) el.textContent = valor; }
  function mostrar(el, visivel) { if (el) el.hidden = !visivel; }

  function contatos(loja) {
    var c = loja && loja.contato && typeof loja.contato === 'object' ? loja.contato : {};
    var email = texto(c.email);
    var instagram = texto(c.instagram).replace(/^@+/, '');
    return {
      whatsapp: V.numeroWhatsapp(loja),
      email: EMAIL.test(email) ? email : '',
      instagram: INSTAGRAM.test(instagram) ? instagram : '',
    };
  }

  function configurarLink(a, href, rotulo) {
    if (!a) return;
    href = texto(href);
    if (!href) { a.hidden = true; return; }
    a.textContent = rotulo;
    a.setAttribute('href', href);
    a.hidden = false;
    if (window.LinksSeguros && window.LinksSeguros.proteger) window.LinksSeguros.proteger(a);
    else a.removeAttribute('href');
  }

  function paragrafos(t) {
    return t.split(/\n\s*\n/).map(function (bloco) {
      var p = document.createElement('p');
      bloco.trim().split('\n').forEach(function (linha, i) {
        if (i) p.appendChild(document.createElement('br'));
        p.appendChild(document.createTextNode(linha.trim()));
      });
      return p;
    });
  }

  function itemContato(rotulo, valor, href, externo) {
    var li = document.createElement('li');
    li.className = 'contato-item';
    var r = document.createElement('span');
    r.className = 'contato-rotulo';
    r.textContent = rotulo;
    var v = document.createElement(href ? 'a' : 'span');
    v.className = 'contato-valor';
    v.textContent = valor;
    if (href) {
      v.setAttribute('href', href);
      if (externo) { v.setAttribute('target', '_blank'); v.setAttribute('rel', 'noopener noreferrer'); }
    }
    li.append(r, v);
    return li;
  }

  function preencher(loja) {
    var nome = texto(loja.nome);
    var c = contatos(loja);

    var lista = document.querySelector('.contato-lista');
    if (lista) {
      var itens = [];
      if (c.whatsapp) itens.push(itemContato('WhatsApp', V.formatarWhatsapp(c.whatsapp), V.linkWhatsapp(c.whatsapp, 'Olá! Vim pelo site da loja.'), true));
      if (c.email) itens.push(itemContato('E-mail', c.email, 'mailto:' + c.email, false));
      if (c.instagram) itens.push(itemContato('Instagram', '@' + c.instagram, 'https://www.instagram.com/' + c.instagram + '/', true));
      var cidade = texto(loja.cidade);
      if (cidade) itens.push(itemContato('Cidade', cidade));
      lista.replaceChildren.apply(lista, itens);
      mostrar(lista, itens.length > 0);
      mostrar(document.querySelector('.contato-vazio'), itens.length === 0);
      V.botaoWhatsapp(document.querySelector('.painel-acoes .convite-whatsapp'), loja, 'Olá! Vim pelo site da loja.');
    }

    var sobre = document.querySelector('.sobre-texto');
    if (sobre) {
      var t = texto(loja.sobre) || texto(loja.descricao);
      sobre.replaceChildren.apply(sobre, t ? paragrafos(t) : paragrafos('Em breve, mais sobre a loja.'));
    }

    if (!nome) return;

    V.titulo(TITULOS[V.pagina] || '', loja);
    definir(document.querySelector('.topo .logo-texto'), nome);
    definir(document.querySelector('.rodape-nome'), nome);
    definir(document.querySelector('.rodape-copy'), '© ' + new Date().getFullYear() + ' ' + nome + '. Todos os direitos reservados.');

    var descricao = texto(loja.descricao);
    var pDescricao = document.querySelector('.rodape-texto');
    definir(pDescricao, descricao);
    mostrar(pDescricao, !!descricao);

    var rodape = document.querySelector('.rodape-contato');
    if (rodape) {
      var linhas = [texto(loja.cidade), c.email, c.whatsapp ? V.formatarWhatsapp(c.whatsapp) : '', c.instagram ? '@' + c.instagram : '']
        .filter(Boolean);
      var nos = [];
      linhas.forEach(function (l, i) {
        if (i) nos.push(document.createElement('br'));
        nos.push(document.createTextNode(l));
      });
      rodape.replaceChildren.apply(rodape, nos);
      mostrar(rodape, linhas.length > 0);
    }

    var conta = texto(loja.contaMercadoLivre);
    var links = document.querySelectorAll('.rodape-links .flink');
    configurarLink(links[0], loja.linkMercadoLivre, conta ? 'Mercado Livre — ' + conta : 'Mercado Livre');
    configurarLink(links[1], loja.linkShopee, 'Shopee');
    mostrar(document.querySelector('.rodape-links'), Array.prototype.some.call(links, function (a) { return !a.hidden; }));

    var aviso = texto(loja.aviso);
    var paragrafosAviso = document.querySelectorAll('.aviso .aviso-texto');
    definir(paragrafosAviso[0], aviso);
    mostrar(paragrafosAviso[0], !!aviso);
    if (paragrafosAviso[1]) {
      definir(paragrafosAviso[1].querySelector('.aviso-conta'), conta);
      mostrar(paragrafosAviso[1], !!conta);
    }
    mostrar(document.querySelector('.aviso'), !!aviso || !!conta);
  }

  if (V && V.dados) V.dados.then(function (d) { if (d.loja) preencher(d.loja); });
})();
