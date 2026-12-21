// Camada visual e interação. Não sabe nada sobre o formato do arquivo.
const Grifos = (function () {
  let ctx = null;        // { raiz, docId, secao, secoes }
  let selecao = null;    // cópia da última seleção válida
  let idTocado = null;   // grifo clicado
  let barra, botaoGrifar, botaoRemover, painel, lista, resumo;

  // Texto da área sem espaços + de qual nó/posição veio cada caractere
  function mapear(raiz) {
    const andarilho = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    const letras = [], mapa = [];
    let no;
    while ((no = andarilho.nextNode())) {
      if (no.parentElement.closest('script, style, svg')) continue;
      for (let i = 0; i < no.data.length; i++) {
        if (/\s/.test(no.data[i])) continue;
        letras.push(no.data[i]);
        mapa.push({ no: no, pos: i });
      }
    }
    return { texto: letras.join(''), mapa: mapa };
  }

  function posicoes(mapa, range) {
    let inicio = -1, fim = -1;
    mapa.forEach(function (m, i) {
      if (!range.intersectsNode(m.no)) return;
      if (m.no === range.startContainer && m.pos < range.startOffset) return;
      if (m.no === range.endContainer && m.pos >= range.endOffset) return;
      if (inicio === -1) inicio = i;
      fim = i + 1;
    });
    return inicio === -1 ? null : { inicio: inicio, fim: fim };
  }

  // Envolve cada pedaço de nó de texto em um <mark> (atravessa parágrafos sem quebrar o HTML)
  function pintar(mapa, inicio, fim, id) {
    const pedacos = [];
    for (let i = inicio; i < fim; i++) {
      const m = mapa[i];
      const ultimo = pedacos[pedacos.length - 1];
      if (ultimo && ultimo.no === m.no) ultimo.fim = m.pos + 1;
      else pedacos.push({ no: m.no, inicio: m.pos, fim: m.pos + 1 });
    }
    pedacos.forEach(function (p) {
      const range = document.createRange();
      range.setStart(p.no, p.inicio);
      range.setEnd(p.no, p.fim);
      const mark = document.createElement('mark');
      mark.className = 'grifo';
      mark.dataset.grifo = id;
      range.surroundContents(mark);
    });
  }

  function despintar(id) {
    if (!ctx) return;
    ctx.raiz.querySelectorAll('mark[data-grifo="' + id + '"]').forEach(function (mark) {
      const pai = mark.parentNode;
      while (mark.firstChild) pai.insertBefore(mark.firstChild, mark);
      mark.remove();
      pai.normalize();
    });
  }

  function gravar(grifos) {
    if (!Armazenamento.salvar(ctx.docId, grifos)) {
      alert('Não foi possível salvar. O grifo se perderá ao fechar a página.');
    }
  }

  // Localiza e pinta os grifos da área atual
  function aplicar() {
    const grifos = Armazenamento.listar(ctx.docId);
    if (!grifos.length) return desenharPainel(grifos);

    grifos.forEach(function (g) {
      const daqui = g.secao === ctx.secao;
      // de outra seção: só procura se o texto sumiu de lá (ou a seção deixou de existir)
      const orfao = !daqui && (g.pendente || !ctx.secoes.includes(g.secao));
      if (!daqui && !orfao) return;

      const atual = mapear(ctx.raiz);
      const r = Ancora.localizar(atual.texto, g, orfao);
      if (r) {
        pintar(atual.mapa, r.inicio, r.fim, g.id);
        // renova o contexto para acompanhar a evolução do material
        Object.assign(g, Ancora.criarUnica(atual.texto, r.inicio, r.fim), { secao: ctx.secao, pendente: false });
      } else if (daqui) {
        g.pendente = true;
      }
    });
    gravar(grifos);
    desenharPainel(grifos);
  }

  // Cria um grifo novo, ou reancora um existente quando "id" é informado
  function grifar(id) {
    if (!ctx || !selecao) return;
    const atual = mapear(ctx.raiz);
    const p = posicoes(atual.mapa, selecao.range);
    if (!p) return;

    const ancora = Ancora.criarUnica(atual.texto, p.inicio, p.fim);
    if (!ancora) {
      alert('Esse trecho se repete demais. Selecione um pedaço maior.');
      return;
    }

    const grifos = Armazenamento.listar(ctx.docId);
    let grifo = grifos.find(function (g) { return g.id === id; });
    if (!grifo) {
      grifo = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), criadoEm: new Date().toISOString() };
      grifos.push(grifo);
    }
    Object.assign(grifo, ancora, { texto: selecao.texto, secao: ctx.secao, pendente: false });

    despintar(grifo.id);
    const novo = mapear(ctx.raiz);
    pintar(novo.mapa, p.inicio, p.fim, grifo.id);
    gravar(grifos);
    limparSelecao();
    desenharPainel(grifos);
  }

  function remover(id) {
    despintar(id);
    const grifos = Armazenamento.listar(ctx.docId).filter(function (g) { return g.id !== id; });
    gravar(grifos);
    limparSelecao();
    desenharPainel(grifos);
  }

  function limparSelecao() {
    window.getSelection().removeAllRanges();
    selecao = idTocado = null;
    atualizarBarra();
  }

  function atualizarBarra() {
    botaoGrifar.hidden = !selecao;
    botaoRemover.hidden = !idTocado;
    barra.hidden = !selecao && !idTocado;
    if (ctx) ctx.raiz.querySelectorAll('mark[data-grifo]').forEach(function (mark) {
      mark.classList.toggle('ativo', mark.dataset.grifo === idTocado);
    });
  }

  function botao(texto, acao) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    // não deixa o clique desfazer a seleção
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    b.addEventListener('click', acao);
    return b;
  }

  function desenharPainel(grifos) {
    painel.hidden = !grifos.length;
    const pendentes = grifos.filter(function (g) { return g.pendente; }).length;
    resumo.textContent = 'Grifos (' + grifos.length + ')' + (pendentes ? ' · ' + pendentes + ' não localizado(s)' : '');
    lista.textContent = '';
    grifos.forEach(function (g) {
      const item = document.createElement('li');
      const trecho = document.createElement('q');
      trecho.textContent = g.texto.length > 90 ? g.texto.slice(0, 90) + '…' : g.texto;
      item.appendChild(trecho);
      const acoes = document.createElement('div');
      acoes.className = 'acoes';
      if (g.pendente) {
        item.className = 'pendente';
        const situacao = document.createElement('span');
        situacao.className = 'situacao';
        situacao.textContent = 'Não localizado. Selecione o novo trecho e reanexe.';
        item.appendChild(situacao);
        acoes.append(botao('Reanexar à seleção', function () {
          if (selecao) grifar(g.id);
          else alert('Selecione antes o novo trecho no texto.');
        }));
      }
      acoes.append(botao('Excluir', function () { remover(g.id); }));
      item.appendChild(acoes);
      lista.appendChild(item);
    });
  }

  function montarInterface() {
    barra = document.createElement('div');
    barra.className = 'barra-grifo';
    barra.setAttribute('role', 'toolbar');
    barra.setAttribute('aria-label', 'Ações de grifo');
    botaoGrifar = botao('Grifar', function () { grifar(); });
    botaoRemover = botao('Remover grifo', function () { remover(idTocado); });
    barra.append(botaoGrifar, botaoRemover);

    painel = document.createElement('details');
    painel.className = 'painel-grifos';
    resumo = document.createElement('summary');
    // abrir o painel não desfaz a seleção (necessário para reanexar)
    resumo.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    lista = document.createElement('ul');
    painel.append(resumo, lista);
    painel.hidden = true;

    document.querySelector('header').after(painel);
    document.body.appendChild(barra);
    atualizarBarra();

    // selectionchange cobre mouse, toque, alças do celular e teclado
    document.addEventListener('selectionchange', function () {
      if (!ctx) return;
      const s = window.getSelection();
      const texto = s.toString().trim();
      if (!s.isCollapsed && texto && ctx.raiz.contains(s.anchorNode) && ctx.raiz.contains(s.focusNode)) {
        selecao = { range: s.getRangeAt(0).cloneRange(), texto: texto };
        idTocado = null;
      } else {
        selecao = null;
      }
      atualizarBarra();
    });

    document.addEventListener('click', function (e) {
      if (!ctx || barra.contains(e.target) || painel.contains(e.target)) return;
      const mark = ctx.raiz.contains(e.target) && e.target.closest('mark[data-grifo]');
      idTocado = mark && window.getSelection().isCollapsed ? mark.dataset.grifo : null;
      atualizarBarra();
    });
  }

  function abrir(raiz, docId, secao, secoes) {
    ctx = { raiz: raiz, docId: docId, secao: secao || '', secoes: secoes || [''] };
    selecao = idTocado = null;
    atualizarBarra();
    aplicar();
  }

  function fechar() {
    ctx = selecao = idTocado = null;
    atualizarBarra();
    painel.hidden = true;
  }

  montarInterface();
  return { abrir: abrir, fechar: fechar };
})();
