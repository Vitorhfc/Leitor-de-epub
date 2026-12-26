// Camada visual e interação. Não sabe nada sobre o formato do arquivo.
const Grifos = (function () {
  let ctx = null;        // { raiz, docId, secao, secoes }
  let selecao = null;    // cópia da última seleção válida
  let idTocado = null;   // grifo clicado
  let acao = null;
  let aba = 'marcacoes', editor, campo, emEdicao;
  let barra, painel, lista, resumo;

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

  const TIPOS = { grifos: 'Grifo', sublinhados: 'Sublinhado', notas: 'Nota' };
  const CORES = ['amarelo', 'verde', 'azul', 'rosa', 'laranja'];
  function corDe(item) { return CORES.includes(item.cor) ? item.cor : CORES[0]; }

  function despintar() {
    ctx.raiz.querySelectorAll('mark.marcacao').forEach(function (mark) {
      const pai = mark.parentNode;
      while (mark.firstChild) pai.insertBefore(mark.firstChild, mark);
      mark.remove();
      pai.normalize();
    });
  }

  // Um único <mark> por pedaço: as camadas nunca se aninham nem se apagam
  function pintar(mapa, faixas) {
    const cortes = Array.from(new Set(faixas.flatMap(function (f) { return [f.inicio, f.fim]; })))
      .sort(function (a, b) { return a - b; });
    const pedacos = [];
    for (let c = 0; c < cortes.length - 1; c++) {
      const a = cortes[c], b = cortes[c + 1];
      const aqui = faixas.filter(function (f) { return f.inicio <= a && f.fim >= b; });
      if (!aqui.length) continue;
      let ultimo = null;
      for (let i = a; i < b; i++) {
        const m = mapa[i];
        if (ultimo && ultimo.no === m.no) ultimo.fim = m.pos + 1;
        else pedacos.push(ultimo = { no: m.no, inicio: m.pos, fim: m.pos + 1, aqui: aqui });
      }
      // inclui o espaço até o pedaço seguinte, se a marcação continua
      if (mapa[b] && mapa[b].no === ultimo.no && aqui.some(function (f) { return f.fim > b; })) ultimo.fim = mapa[b].pos;
    }
    // o indicador de nota vai só no último pedaço dela (é desenhado por CSS, sem texto)
    faixas.filter(function (f) { return f.tipo === 'notas'; }).forEach(function (f) {
      const p = pedacos.filter(function (p) { return p.aqui.includes(f); }).pop();
      if (p) p.fimDeNota = true;
    });
    // de trás para frente, para as posições anteriores continuarem válidas
    pedacos.reverse().forEach(function (p) {
      const range = document.createRange();
      range.setStart(p.no, p.inicio);
      range.setEnd(p.no, p.fim);
      const mark = document.createElement('mark');
      mark.className = 'marcacao';
      mark.dataset.ids = p.aqui.map(function (f) { return f.item.id; }).join(' ');
      p.aqui.forEach(function (f) { // a mais recente vence
        mark.dataset[{ grifos: 'g', sublinhados: 's', notas: 'n' }[f.tipo]] = corDe(f.item);
      });
      if (p.fimDeNota) mark.dataset.nf = '';
      range.surroundContents(mark);
    });
  }

  // Capítulo, página ou título onde o trecho está (só informativo)
  function localDe(no) {
    if (ctx.secoes.length > 1) return 'Capítulo ' + (ctx.secoes.indexOf(ctx.secao) + 1);
    const folha = no.parentElement.closest('.folha-pdf');
    if (folha) return 'Página ' + (Array.from(ctx.raiz.querySelectorAll('.folha-pdf')).indexOf(folha) + 1);
    const titulo = Array.from(ctx.raiz.querySelectorAll('h1, h2, h3, h4, h5, h6')).filter(function (h) {
      return h.contains(no) || h.compareDocumentPosition(no) & Node.DOCUMENT_POSITION_FOLLOWING;
    }).pop();
    return titulo ? titulo.textContent : 'Início do documento';
  }

  // Relê o que está salvo, localiza e redesenha a área atual
  function aplicar() {
    despintar();
    const atual = mapear(ctx.raiz);
    const faixas = [];
    Object.keys(TIPOS).forEach(function (tipo) {
      const itens = Armazenamento.listar(ctx.docId, tipo);
      if (!itens) return;
      const antes = JSON.stringify(itens);
      itens.forEach(function (g) {
        const daqui = g.secao === ctx.secao;
        const orfao = !daqui && (g.pendente || !ctx.secoes.includes(g.secao));
        if (!daqui && !orfao) return;
        const r = Ancora.localizar(atual.texto, g, orfao);
        if (r) {
          if (tipo === 'notas') g.local = localDe(atual.mapa[r.inicio].no);
          faixas.push({ inicio: r.inicio, fim: r.fim, item: g, tipo: tipo });
          Object.assign(g, Ancora.criarUnica(atual.texto, r.inicio, r.fim), { secao: ctx.secao, pendente: false });
        } else if (daqui) {
          g.pendente = true;
        }
      });
      if (JSON.stringify(itens) !== antes) Armazenamento.salvar(ctx.docId, itens, tipo);
    });
    pintar(atual.mapa, faixas);
    desenharPainel();
    atualizarBarra();
  }

  // Grava primeiro; a tela só muda se a gravação der certo
  function alterar(tipo, mudanca) {
    const itens = Armazenamento.listar(ctx.docId, tipo);
    if (!itens) return alert('Os dados salvos estão ilegíveis. Nada foi alterado para não perdê-los.');
    if (!Armazenamento.salvar(ctx.docId, mudanca(itens), tipo)) {
      return alert('Não foi possível salvar. Nada foi alterado.');
    }
    aplicar();
    return true;
  }

  // Cria uma marcação, ou reancora a existente quando "id" é informado
  function ancorar() {
    if (!ctx || !selecao) return;
    const atual = mapear(ctx.raiz);
    const p = posicoes(atual.mapa, selecao.range);
    if (!p) return;
    const ancora = Ancora.criarUnica(atual.texto, p.inicio, p.fim);
    if (!ancora) return alert('Esse trecho se repete demais. Selecione um pedaço maior.');
    return Object.assign(ancora, { texto: selecao.texto, secao: ctx.secao, pendente: false });
  }

  function igual(g, a) { return g.secao === a.secao && g.chave === a.chave && g.antes === a.antes && g.depois === a.depois; }

  function novoItem() {
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), criadoEm: new Date().toISOString() };
  }

  function marcar(tipo, cor, id) {
    const ancora = ancorar();
    if (!ancora) return;
    const ok = alterar(tipo, function (itens) {
      let item = itens.find(function (g) {
        return id ? g.id === id : igual(g, ancora);
      });
      if (!item) {
        item = novoItem();
        itens.push(item);
      }
      Object.assign(item, ancora, cor ? { cor: cor } : {});
      return itens;
    });
    if (ok) limparSelecao();
  }

  // Abre o editor de uma nota existente ou de um rascunho ancorado na seleção
  function editar(nota) {
    emEdicao = nota;
    editor.querySelector('q').textContent = nota.texto;
    campo.value = nota.nota || '';
    editor.querySelector('.excluir').hidden = !nota.id;
    editor.showModal();
    campo.focus();
  }

  function novaNota() {
    const ancora = ancorar();
    if (!ancora) return;
    const existente = (Armazenamento.listar(ctx.docId, 'notas') || []).find(function (g) { return igual(g, ancora); });
    editar(existente || ancora);
  }

  // O editor só fecha depois que a nota foi gravada de fato
  function salvarNota() {
    const conteudo = campo.value.trim();
    if (!conteudo) return campo.focus();
    const ok = alterar('notas', function (itens) {
      let item = itens.find(function (g) { return g.id === emEdicao.id; });
      if (!item) itens.push(item = Object.assign(novoItem(), emEdicao));
      Object.assign(item, { nota: conteudo, modificadoEm: new Date().toISOString() });
      return itens;
    });
    if (ok) { editor.close(); limparSelecao(); }
  }

  function descartar() {
    if (campo.value.trim() === (emEdicao.nota || '') || confirm('Descartar o que você escreveu?')) editor.close();
  }

  function excluirNota(id) {
    if (!confirm('Excluir esta nota?')) return;
    remover('notas', id);
    if (editor.open) editor.close();
  }

  async function irPara(g) {
    if (g.secao !== ctx.secao && ctx.navegar) await ctx.navegar(g.secao);
    const mark = ctx && ctx.raiz.querySelector('mark[data-ids~="' + g.id + '"]');
    if (!mark) return alert('O trecho não foi localizado. A nota continua salva.');
    if (!matchMedia('(min-width: 70rem)').matches) painel.open = false;
    mark.scrollIntoView({ block: 'center' });
  }

  function recolorir(tipo, id, cor) {
    alterar(tipo, function (itens) {
      itens.forEach(function (g) { if (g.id === id) g.cor = cor; });
      return itens;
    });
  }

  function remover(tipo, id) {
    if (alterar(tipo, function (itens) { return itens.filter(function (g) { return g.id !== id; }); })) limparSelecao();
  }

  function limparSelecao() {
    window.getSelection().removeAllRanges();
    selecao = idTocado = acao = null;
    atualizarBarra();
  }

  function cores(rotulo, atual, escolher) {
    const grupo = document.createElement('div');
    grupo.className = 'cores';
    CORES.forEach(function (cor) {
      const b = botao('', function () { escolher(cor); });
      b.className = 'cor';
      b.dataset.cor = cor;
      b.setAttribute('aria-label', rotulo + ' ' + cor);
      b.setAttribute('aria-pressed', String(cor === atual));
      grupo.appendChild(b);
    });
    return grupo;
  }

  function atualizarBarra() {
    barra.textContent = '';
    if (selecao && acao) {
      barra.append(botao('‹', function () { acao = null; atualizarBarra(); }),
        cores(TIPOS[acao], null, function (cor) { marcar(acao, cor); }));
    } else if (selecao) {
      barra.append(botao('Grifar', function () { acao = 'grifos'; atualizarBarra(); }),
        botao('Sublinhar', function () { acao = 'sublinhados'; atualizarBarra(); }),
        botao('Nota', novaNota));
    } else if (ctx && idTocado) {
      (Armazenamento.listar(ctx.docId, 'notas') || []).filter(function (g) { return idTocado.includes(g.id); }).forEach(function (g) {
        const b = botao('Nota: ' + (g.nota.length > 40 ? g.nota.slice(0, 40) + '…' : g.nota), function () { editar(g); });
        b.className = 'ver-nota';
        const linha = document.createElement('div');
        linha.className = 'linha';
        linha.appendChild(b);
        barra.appendChild(linha);
      });
      ['grifos', 'sublinhados'].forEach(function (tipo) {
        const item = (Armazenamento.listar(ctx.docId, tipo) || []).filter(function (g) { return idTocado.includes(g.id); }).pop();
        if (!item) return;
        const linha = document.createElement('div');
        linha.className = 'linha';
        linha.append(TIPOS[tipo], cores(TIPOS[tipo], corDe(item), function (cor) { recolorir(tipo, item.id, cor); }),
          botao('Remover', function () { remover(tipo, item.id); }));
        barra.appendChild(linha);
      });
    }
    barra.hidden = !barra.childNodes.length;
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

  // Caderno: notas do documento, sem âncora. Grava a cada digitação.
  const rascunhos = {}; // texto que não coube no armazenamento, para não se perder ao redesenhar

  function quando(iso) { return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }); }

  function salvarCaderno(docId, id, mudanca) {
    const itens = Armazenamento.listar(docId, 'caderno');
    return !!itens && Armazenamento.salvar(docId, mudanca(itens), 'caderno');
  }

  function desenharCaderno() {
    const docId = ctx.docId;
    const itens = Armazenamento.listar(docId, 'caderno');
    const topo = document.createElement('li');
    lista.appendChild(topo);
    if (!itens) {
      topo.textContent = 'O caderno salvo está ilegível. Nada será alterado para não perdê-lo.';
      return;
    }
    topo.appendChild(botao('Nova nota', function () {
      const nova = Object.assign(novoItem(), { nota: '' });
      nova.modificadoEm = nova.criadoEm;
      if (!salvarCaderno(docId, nova.id, function (l) { return l.concat(nova); })) return alert('Não foi possível criar a nota.');
      desenharPainel();
      lista.querySelector('li:last-child textarea').focus();
    }));
    itens.forEach(function (n) {
      const chave = docId + '|' + n.id;
      const item = document.createElement('li');
      const campoNota = document.createElement('textarea');
      campoNota.rows = 4;
      campoNota.value = chave in rascunhos ? rascunhos[chave] : n.nota;
      campoNota.setAttribute('aria-label', 'Nota do caderno');
      const situacao = document.createElement('small');
      situacao.setAttribute('role', 'status');
      const datas = 'Criada ' + quando(n.criadoEm) + (n.modificadoEm !== n.criadoEm ? ' · editada ' + quando(n.modificadoEm) : '');
      situacao.textContent = chave in rascunhos ? 'Não salvo. Copie o texto antes de sair.' : datas;
      campoNota.addEventListener('input', function () {
        const ok = salvarCaderno(docId, n.id, function (l) {
          let atual = l.find(function (x) { return x.id === n.id; });
          if (!atual) l.push(atual = n);
          Object.assign(atual, { nota: campoNota.value, modificadoEm: new Date().toISOString() });
          return l;
        });
        if (ok) delete rascunhos[chave];
        else rascunhos[chave] = campoNota.value;
        situacao.textContent = ok ? 'Salvo' : 'Não salvo. Copie o texto antes de sair.';
      });
      const excluir = botao('Excluir', function () {
        if (!confirm('Excluir esta nota do caderno?')) return;
        if (!salvarCaderno(docId, n.id, function (l) { return l.filter(function (x) { return x.id !== n.id; }); })) return alert('Não foi possível excluir.');
        delete rascunhos[chave];
        desenharPainel();
      });
      item.append(campoNota, situacao, excluir);
      lista.appendChild(item);
    });
  }

  function conferir(impressao) {
    if (!ctx) return;
    const chave = 'leitor:arquivo:v1:' + ctx.docId;
    try {
      const anterior = localStorage.getItem(chave);
      localStorage.setItem(chave, impressao);
      if (anterior && anterior !== impressao) {
        alert('Este arquivo é diferente do último aberto com o mesmo nome. Marcações, notas e caderno são compartilhados entre eles.');
      }
    } catch (erro) {
      console.error('Não foi possível conferir o arquivo', erro);
    }
  }

  function desenharPainel() {
    const todos = [];
    let ilegivel = false;
    Object.keys(TIPOS).forEach(function (tipo) {
      const itens = Armazenamento.listar(ctx.docId, tipo);
      if (!itens) ilegivel = true;
      else itens.forEach(function (g) { todos.push({ tipo: tipo, g: g }); });
    });
    painel.hidden = false;
    const visiveis = todos.filter(function (x) { return (x.tipo === 'notas') === (aba === 'notas'); });
    const pendentes = todos.filter(function (x) { return x.g.pendente; }).length;
    document.getElementById('estudo').toggleAttribute('data-alerta', pendentes > 0 || ilegivel);
    resumo.textContent = 'Estudo' + (pendentes ? ' · ' + pendentes + ' não localizada(s)' : '') +
      (ilegivel ? ' · erro de leitura' : '');
    lista.textContent = '';
    const abas = document.createElement('li');
    abas.className = 'abas';
    [['marcacoes', 'Marcações'], ['notas', 'Notas'], ['caderno', 'Caderno']].forEach(function (a) {
      const b = botao(a[1], function () { aba = a[0]; desenharPainel(); });
      b.setAttribute('aria-pressed', String(aba === a[0]));
      abas.appendChild(b);
    });
    lista.appendChild(abas);
    if (aba === 'caderno') return desenharCaderno();
    visiveis.forEach(function (x) {
      const g = x.g, tipo = x.tipo;
      const item = document.createElement('li');
      const nome = document.createElement('small');
      const ehNota = tipo === 'notas';
      nome.textContent = ehNota ? (g.local || '') + ' · ' + new Date(g.modificadoEm).toLocaleDateString('pt-BR') : TIPOS[tipo];
      const trecho = document.createElement('q');
      trecho.dataset.cor = corDe(g);
      trecho.textContent = g.texto.length > 90 ? g.texto.slice(0, 90) + '…' : g.texto;
      const acoes = document.createElement('div');
      acoes.className = 'acoes';
      item.append(nome, trecho);
      if (ehNota) {
        const corpo = document.createElement('p');
        corpo.textContent = g.nota;
        item.appendChild(corpo);
      }
      if (g.pendente) {
        item.className = 'pendente';
        const situacao = document.createElement('span');
        situacao.className = 'situacao';
        situacao.textContent = 'Não localizado. Selecione o novo trecho e reanexe.';
        item.appendChild(situacao);
        acoes.append(botao('Reanexar à seleção', function () {
          if (selecao) marcar(tipo, ehNota ? null : corDe(g), g.id);
          else alert('Selecione antes o novo trecho no texto.');
        }));
      }
      if (ehNota) {
        if (!g.pendente) acoes.append(botao('Ir ao trecho', function () { irPara(g); }));
        acoes.append(botao('Editar', function () { editar(g); }), botao('Excluir', function () { excluirNota(g.id); }));
      } else {
        acoes.append(cores(TIPOS[tipo], corDe(g), function (cor) { recolorir(tipo, g.id, cor); }),
          botao('Excluir', function () { remover(tipo, g.id); }));
      }
      item.appendChild(acoes);
      lista.appendChild(item);
    });
  }

  function montarInterface() {
    barra = document.createElement('div');
    barra.className = 'barra-grifo';
    barra.setAttribute('role', 'toolbar');
    barra.setAttribute('aria-label', 'Ações de marcação');
    editor = document.createElement('dialog');
    editor.className = 'editor-nota';
    editor.innerHTML = '<q></q><label>Sua nota<textarea rows="6"></textarea></label><div class="acoes"></div>';
    campo = editor.querySelector('textarea');
    const excluir = botao('Excluir', function () { excluirNota(emEdicao.id); });
    excluir.className = 'excluir';
    editor.querySelector('.acoes').append(excluir, botao('Cancelar', descartar), botao('Salvar', salvarNota));
    editor.addEventListener('cancel', function (e) { e.preventDefault(); descartar(); });
    document.body.appendChild(editor);

    painel = document.createElement('details');
    painel.className = 'painel-grifos';
    resumo = document.createElement('summary');
    // abrir o painel não desfaz a seleção (necessário para reanexar)
    resumo.addEventListener('pointerdown', function (e) { e.preventDefault(); });
    lista = document.createElement('ul');
    painel.append(resumo, lista);
    painel.hidden = true;

    document.querySelector('header').after(painel);
    const abridor = document.getElementById('estudo');
    abridor.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // mantém a seleção
    abridor.addEventListener('click', function () { if (ctx) painel.open = !painel.open; });
    painel.addEventListener('toggle', function () { abridor.setAttribute('aria-expanded', String(painel.open)); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !editor.open) painel.open = false; });
    window.addEventListener('beforeunload', function (e) { if (Object.keys(rascunhos).length) e.preventDefault(); });
    document.body.appendChild(barra);
    atualizarBarra();

    // selectionchange cobre mouse, toque, alças do celular e teclado
    document.addEventListener('selectionchange', function () {
      if (!ctx) return;
      const s = window.getSelection();
      const texto = s.toString().trim();
      if (!s.isCollapsed && texto && ctx.raiz.contains(s.anchorNode) && ctx.raiz.contains(s.focusNode)) {
        if (!selecao || selecao.texto !== texto) acao = null;
        selecao = { range: s.getRangeAt(0).cloneRange(), texto: texto };
        idTocado = null;
      } else {
        selecao = null;
      }
      atualizarBarra();
    });

    document.addEventListener('click', function (e) {
      if (!ctx || !e.target.isConnected || barra.contains(e.target) || editor.contains(e.target) || painel.contains(e.target)) return;
      const mark = ctx.raiz.contains(e.target) && e.target.closest('mark.marcacao');
      idTocado = mark && window.getSelection().isCollapsed ? mark.dataset.ids.split(' ') : null;
      atualizarBarra();
    });
  }

  function abrir(raiz, docId, secao, secoes, navegar) {
    ctx = { raiz: raiz, docId: docId, secao: secao || '', secoes: secoes || [''], navegar: navegar };
    selecao = idTocado = acao = null;
    aplicar();
  }

  function fechar() {
    ctx = selecao = idTocado = null;
    atualizarBarra();
    painel.hidden = true;
    painel.open = false;
    if (editor.open) editor.close();
  }

  montarInterface();
  return {
    abrir: abrir, fechar: fechar, conferir: conferir,
    docId: function () { return ctx && ctx.docId; },
    temRascunho: function (docId) { return Object.keys(rascunhos).some(function (k) { return k.startsWith(docId + '|'); }); }
  };
})();
