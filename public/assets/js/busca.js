(function () {
  'use strict';

  var V = window.Vitrine = window.Vitrine || {};
  var busca = V.pedido.busca;
  var noCatalogo = V.pagina === 'catalogo';

  if (V.pagina === 'inicio' && (busca || V.pedido.temCategoria)) {
    location.replace(V.urlCatalogo({ categoria: V.pedido.categoria, busca: busca }));
    return;
  }

  var categoriaAtual = '';
  var IMAGEM = /^\/img\/produtos\/[a-z0-9][a-z0-9._~-]*\.(?:webp|jpe?g|png)$/;
  var normalizar = function (t) { return String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); };

  function indexar(d) {
    if (!d || !Array.isArray(d.produtos)) return [];
    var nomes = {};
    (d.categorias || []).forEach(function (c) {
      if (c && typeof c.slug === 'string') nomes[c.slug] = String(c.nome || '').trim();
    });
    var reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    return d.produtos
      .filter(function (p) { return p && p.publicado !== false && typeof p.nome === 'string' && p.nome.trim(); })
      .map(function (p) {
        var categoria = Object.prototype.hasOwnProperty.call(nomes, p.categoria) ? nomes[p.categoria] : '';
        return {
          nome: p.nome.trim(),
          categoria: categoria,
          preco: typeof p.preco === 'number' && isFinite(p.preco) && p.preco > 0 ? reais.format(p.preco) : '',
          imagem: typeof p.imagem === 'string' && IMAGEM.test(p.imagem) ? p.imagem : '',
          alvo: normalizar(p.nome + ' ' + categoria),
        };
      });
  }

  function prepararCampo(campo) {
    var caixa = campo.closest('.busca');
    var lista = document.getElementById('sugestoes');
    var botaoLimpar = caixa && caixa.querySelector('.busca-limpar');
    var botaoIr = caixa && caixa.querySelector('.busca-ir');
    var lupa = caixa && caixa.querySelector('.busca-lupa');
    var produtos = [];
    var opcoes = [];
    var ativa = -1;

    campo.maxLength = V.MAX_BUSCA;
    campo.setAttribute('enterkeyhint', 'search');
    if (noCatalogo && busca) campo.value = busca;

    function buscar(termo, categoria) {
      location.assign(V.urlCatalogo({ categoria: categoria, busca: V.limparBusca(termo) }));
    }

    function fechar() {
      opcoes = [];
      ativa = -1;
      campo.setAttribute('aria-expanded', 'false');
      campo.removeAttribute('aria-activedescendant');
      if (!lista) return;
      lista.hidden = true;
      lista.replaceChildren();
    }

    function marcar(i) {
      ativa = i;
      opcoes.forEach(function (o, k) { o.el.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      if (i < 0) { campo.removeAttribute('aria-activedescendant'); return; }
      campo.setAttribute('aria-activedescendant', opcoes[i].el.id);
      opcoes[i].el.scrollIntoView({ block: 'nearest' });
    }

    function opcao(id, classe, filhos, acao) {
      var li = document.createElement('li');
      li.id = id;
      li.className = classe;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      filhos.forEach(function (f) { li.appendChild(f); });
      li.addEventListener('mousedown', function (e) { e.preventDefault(); });
      li.addEventListener('click', acao);
      opcoes.push({ el: li, acao: acao });
      return li;
    }

    function el(tag, classe, conteudo) {
      var e = document.createElement(tag);
      e.className = classe;
      if (conteudo !== undefined) e.textContent = conteudo;
      return e;
    }

    function atualizar() {
      if (botaoLimpar) botaoLimpar.hidden = !campo.value;
      var termo = V.limparBusca(campo.value);
      if (!lista || !termo) { fechar(); return; }
      var palavras = normalizar(termo).split(' ').filter(Boolean);
      var achados = produtos
        .filter(function (p) { return palavras.every(function (w) { return p.alvo.indexOf(w) !== -1; }); })
        .map(function (p, i) { return { p: p, i: i, comeca: normalizar(p.nome).indexOf(palavras[0]) === 0 ? 0 : 1 }; })
        .sort(function (a, b) { return (a.comeca - b.comeca) || (a.i - b.i); })
        .slice(0, 5)
        .map(function (x) { return x.p; });

      opcoes = [];
      ativa = -1;
      var itens = achados.map(function (p, k) {
        var foto = el('span', 'sugestao-foto');
        if (p.imagem) {
          var img = document.createElement('img');
          img.setAttribute('src', p.imagem);
          img.setAttribute('alt', '');
          foto.appendChild(img);
        }
        var textoOpcao = el('span', 'sugestao-texto');
        textoOpcao.appendChild(el('span', 'sugestao-nome', p.nome));
        var info = [p.categoria, p.preco].filter(Boolean).join(' · ');
        if (info) textoOpcao.appendChild(el('span', 'sugestao-info', info));
        return opcao('sugestao-' + k, 'sugestao', [foto, textoOpcao], function () { buscar(p.nome, ''); });
      });
      var rotulo = el('span', 'sugestao-texto');
      rotulo.appendChild(document.createTextNode('Buscar '));
      rotulo.appendChild(el('strong', '', '“' + termo + '”'));
      rotulo.appendChild(document.createTextNode(' no catálogo'));
      var icone = lupa ? [lupa.cloneNode(true)] : [];
      itens.push(opcao('sugestao-todos', 'sugestao sugestao-todos', icone.concat(rotulo), function () { buscar(campo.value, categoriaAtual); }));
      lista.replaceChildren.apply(lista, itens);
      lista.hidden = false;
      campo.setAttribute('aria-expanded', 'true');
    }

    campo.addEventListener('input', atualizar);
    campo.addEventListener('focus', atualizar);
    campo.addEventListener('blur', fechar);
    // No <form> on purpose: the CSP sets form-action 'none'.
    campo.addEventListener('keydown', function (e) {
      if (e.isComposing) return;
      var aberta = lista && !lista.hidden && opcoes.length > 0;
      if (aberta && e.key === 'ArrowDown') { e.preventDefault(); marcar((ativa + 1) % opcoes.length); return; }
      if (aberta && e.key === 'ArrowUp') { e.preventDefault(); marcar(ativa <= 0 ? opcoes.length - 1 : ativa - 1); return; }
      if (aberta && e.key === 'Escape') { e.preventDefault(); fechar(); return; }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      if (aberta && ativa >= 0) opcoes[ativa].acao();
      else buscar(campo.value, categoriaAtual);
    });
    if (botaoIr) botaoIr.addEventListener('click', function () { buscar(campo.value, categoriaAtual); });
    if (botaoLimpar) {
      botaoLimpar.hidden = !campo.value;
      botaoLimpar.addEventListener('click', function () {
        campo.value = '';
        botaoLimpar.hidden = true;
        fechar();
        campo.focus();
      });
    }
    if (V.dados) {
      V.dados.then(function (d) {
        produtos = indexar(d);
        if (document.activeElement === campo) atualizar();
      });
    }
  }

  var campo = document.getElementById('q');
  if (campo) prepararCampo(campo);

  if (!noCatalogo) return;

  var titulo = document.querySelector('.catalogo-titulo');
  if (titulo && busca) titulo.textContent = 'BUSCA: ' + busca.toLocaleUpperCase('pt-BR');
  var semResultado = document.querySelector('.sem-resultado');

  var texto = function (card, sel) { var e = card.querySelector(sel); return e ? e.textContent.trim() : ''; };

  function frase(partes) {
    var p = document.createElement('p');
    p.className = 'resultado-texto';
    partes.forEach(function (t) {
      if (typeof t === 'string') { p.appendChild(document.createTextNode(t)); return; }
      var s = document.createElement('strong');
      s.textContent = t.destaque;
      p.appendChild(s);
    });
    return p;
  }

  function aplicar(d) {
    var grade = document.querySelector('.catalogo-grade');
    var cabecalho = document.querySelector('.catalogo .hd');
    if (!grade) return;
    var loja = d && d.loja;

    var categoria = V.categoriaValida(d);
    categoriaAtual = categoria;
    var consulta = V.consultaCatalogo({ categoria: categoria, busca: busca });
    if (consulta !== location.search) history.replaceState(history.state, '', location.pathname + consulta + location.hash);
    var nomeCategoria = '';
    if (categoria) V.categoriasEmUso(d).forEach(function (c) { if (c.slug === categoria) nomeCategoria = String(c.nome).trim(); });

    var cards = Array.prototype.slice.call(grade.querySelectorAll('.card'));
    var palavras = normalizar(busca).split(' ').filter(Boolean);
    var achados = cards.filter(function (c) {
      if (categoria && c.getAttribute('data-categoria') !== categoria) return false;
      var alvo = normalizar(texto(c, '.cname') + ' ' + texto(c, '.cat'));
      return palavras.every(function (p) { return alvo.indexOf(p) !== -1; });
    });
    var semNada = busca && cards.length > 0 && !achados.length;
    var sugeridos = semNada ? cards.filter(function (c) { return c.hasAttribute('data-personalizado'); }) : [];

    cards.forEach(function (c) { c.hidden = achados.indexOf(c) === -1 && sugeridos.indexOf(c) === -1; });
    if (cards.length) grade.hidden = !achados.length && !sugeridos.length;

    if (semResultado) {
      semResultado.hidden = !semNada;
      V.botaoWhatsapp(semResultado.querySelector('.convite-whatsapp'), semNada ? loja : null, 'Olá! Procuro: ' + busca);
    }

    var rotulo = busca ? 'Busca: ' + busca : nomeCategoria || 'Catálogo';
    if (titulo) titulo.textContent = rotulo.toLocaleUpperCase('pt-BR');
    V.titulo(rotulo, loja);

    if (!busca && !categoria) return;
    if (!cards.length) return;

    var onde = nomeCategoria ? [' em ', { destaque: nomeCategoria }] : [];
    var n = achados.length;
    var aviso;
    if (busca && n) aviso = frase([n + (n === 1 ? ' resultado para ' : ' resultados para '), { destaque: '“' + busca + '”' }].concat(onde, ['.']));
    else if (busca && sugeridos.length) aviso = frase(['Não encontramos ', { destaque: '“' + busca + '”' }].concat(onde, ['. Mas fazemos personalizado:']));
    else if (busca) aviso = frase(['Não encontramos ', { destaque: '“' + busca + '”' }].concat(onde, ['.']));
    else aviso = frase([n + (n === 1 ? ' produto' : ' produtos')].concat(onde, ['.']));

    var voltar = document.createElement('a');
    voltar.className = 'resultado-voltar';
    voltar.setAttribute('href', location.pathname);
    voltar.textContent = 'Ver catálogo completo';
    if (cabecalho) {
      cabecalho.appendChild(voltar);
      cabecalho.after(aviso);
    }
  }

  Promise.all([V.produtosProntos, V.abasProntas, V.dados]).then(function (r) { aplicar(r[2] || null); });
})();
