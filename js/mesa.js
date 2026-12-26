// Vários documentos: cada um roda num <iframe> próprio do mesmo index.html (#painel),
// com seu leitor, rolagem, seleção e grifos isolados. Aqui só há abas e disposição.
const Mesa = (function () {
  if (document.documentElement.hasAttribute('data-painel')) return iniciarPainel();

  const docs = [];
  let lados = [null, null]; // id do documento em cada lado
  let dividido = false, foco = 0, serie = 0;

  const mesa = document.createElement('div');
  mesa.className = 'mesa';
  mesa.hidden = true;
  mesa.innerHTML =
    '<div class="mesa-barra">' +
      '<div class="mesa-abas" role="group" aria-label="Documentos abertos"></div>' +
      '<button type="button" class="mesa-mais" title="Abrir arquivos" aria-label="Abrir arquivos">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>' +
      '<div class="mesa-modo" role="group" aria-label="Exibição">' +
        '<button type="button" data-modo="um" aria-label="Um documento">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/></svg><span>Um</span></button>' +
        '<button type="button" data-modo="dois" aria-label="Dois lado a lado">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M12 5v14"/></svg><span>Lado a lado</span></button>' +
      '</div>' +
    '</div>' +
    '<div class="mesa-palco">' +
      '<div class="mesa-divisor" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Ajustar largura dos lados"></div>' +
    '</div>';
  document.body.appendChild(mesa);

  const abas = mesa.querySelector('.mesa-abas');
  const palco = mesa.querySelector('.mesa-palco');
  const divisor = mesa.querySelector('.mesa-divisor');
  const porId = function (id) { return docs.find(function (d) { return d.id === id; }); };

  function abrir(arquivos) {
    let primeiro = null;
    Array.from(arquivos).forEach(function (arquivo) {
      const chave = [arquivo.name, arquivo.size, arquivo.lastModified].join('|');
      let doc = docs.find(function (d) { return d.chave === chave; }); // já aberto: só mostra
      if (!doc) {
        doc = { id: ++serie, chave: chave, arquivo: arquivo, nome: arquivo.name, frame: document.createElement('iframe') };
        doc.frame.src = location.href.split('#')[0] + '#painel';
        doc.frame.title = arquivo.name;
        docs.push(doc);
        palco.appendChild(doc.frame);
      }
      if (!primeiro) primeiro = doc;
      else if (dividido && lados[1 - foco] === null) lados[1 - foco] = doc.id;
    });
    if (!primeiro) return;
    mesa.hidden = false;
    document.body.dataset.mesa = '';
    mostrar(primeiro.id);
  }

  // Coloca o documento no lado em foco; se ele já está visível, só muda o foco
  function mostrar(id) {
    const onde = lados.indexOf(id);
    if (dividido && onde !== -1) foco = onde;
    else {
      if (dividido && lados[foco] !== null && lados[1 - foco] === null) foco = 1 - foco;
      lados[dividido ? foco : 0] = id;
      if (!dividido) foco = 0;
    }
    desenhar();
  }

  function outroQue(id) {
    const d = docs.find(function (x) { return x.id !== id; });
    return d ? d.id : null;
  }

  function dividir(ligar) {
    if (ligar === dividido) return;
    const atual = lados[foco];
    dividido = ligar;
    foco = 0;
    lados = [atual, ligar ? outroQue(atual) : null];
    desenhar();
    // só um documento aberto: pede o segundo
    if (ligar && docs.length < 2) { foco = 1; inputArquivo.click(); }
  }

  function remover(id) {
    const i = docs.findIndex(function (d) { return d.id === id; });
    if (i === -1) return;
    docs.splice(i, 1)[0].frame.remove();
    lados = lados.map(function (l) { return l === id ? null : l; });
    if (!docs.length) {
      lados = [null, null];
      dividido = false;
      foco = 0;
      mesa.hidden = true;
      abas.textContent = '';
      delete document.body.dataset.mesa;
      return;
    }
    if (docs.length < 2) dividido = false;
    if (lados[0] === null) { lados = [lados[1], null]; foco = 0; }
    if (lados[0] === null) lados[0] = docs[Math.min(i, docs.length - 1)].id;
    if (dividido && lados[1] === null) lados[1] = outroQue(lados[0]);
    if (!dividido) { lados[1] = null; foco = 0; }
    desenhar();
  }

  // O próprio painel confirma antes, caso haja texto não salvo
  function fechar(doc) {
    if (doc.pronto) doc.frame.contentWindow.postMessage({ leitor: 'fechar?' }, '*');
    else remover(doc.id);
  }

  function desenhar() {
    mesa.toggleAttribute('data-dividido', dividido);
    mesa.querySelectorAll('[data-modo]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.modo === 'dois') === dividido));
    });
    docs.forEach(function (d) {
      const lado = lados.indexOf(d.id);
      d.frame.dataset.lado = lado === -1 ? '' : String(lado);
      d.frame.toggleAttribute('data-foco', dividido && lado === foco);
    });
    abas.textContent = '';
    docs.forEach(function (d) {
      const lado = lados.indexOf(d.id);
      const aba = document.createElement('div');
      aba.className = 'mesa-aba';
      aba.toggleAttribute('data-visivel', lado !== -1);
      aba.toggleAttribute('data-foco', lado === foco);

      const nome = document.createElement('button');
      nome.type = 'button';
      nome.className = 'mesa-nome';
      nome.title = d.nome;
      nome.setAttribute('aria-pressed', String(lado !== -1));
      if (dividido && lado !== -1) {
        const marca = document.createElement('small');
        marca.textContent = lado === 0 ? '◧' : '◨';
        marca.setAttribute('aria-label', lado === 0 ? 'no primeiro lado' : 'no segundo lado');
        nome.appendChild(marca);
      }
      const texto = document.createElement('span');
      texto.textContent = d.nome;
      nome.appendChild(texto);
      nome.onclick = function () { mostrar(d.id); };

      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'mesa-x';
      x.textContent = '✕';
      x.setAttribute('aria-label', 'Fechar ' + d.nome);
      x.onclick = function () { fechar(d); };

      aba.append(nome, x);
      abas.appendChild(aba);
    });
    const ativa = abas.querySelector('[data-foco]');
    if (ativa) ativa.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  window.addEventListener('message', function (e) {
    const doc = docs.find(function (d) { return d.frame.contentWindow === e.source; });
    if (!doc || !e.data) return;
    const tipo = e.data.leitor;
    if (tipo === 'pronto' && !doc.pronto) {
      doc.pronto = true;
      doc.frame.contentWindow.postMessage({ leitor: 'abrir', arquivo: doc.arquivo }, '*');
    } else if (tipo === 'aberto') { // um backup .leitor passa a mostrar o nome do livro
      doc.nome = e.data.nome;
      desenhar();
    } else if (tipo === 'foco' && dividido) {
      const lado = lados.indexOf(doc.id);
      if (lado !== -1 && lado !== foco) { foco = lado; desenhar(); }
    } else if (tipo === 'arquivos') abrir(e.data.arquivos);
    else if (tipo === 'fechar') remover(doc.id);
  });

  mesa.querySelector('.mesa-mais').onclick = function () { inputArquivo.click(); };
  mesa.querySelectorAll('[data-modo]').forEach(function (b) {
    b.onclick = function () { dividir(b.dataset.modo === 'dois'); };
  });

  // Divisor arrastável (mouse, toque e setas)
  let corte = 50;
  function cortar(valor) {
    corte = Math.min(75, Math.max(25, valor));
    palco.style.setProperty('--corte', corte + '%');
    divisor.setAttribute('aria-valuenow', String(Math.round(corte)));
  }
  const emPilha = matchMedia('(max-width: 47.99rem)');
  divisor.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    divisor.setPointerCapture(e.pointerId);
    palco.dataset.arrastando = '';
  });
  divisor.addEventListener('pointermove', function (e) {
    if (!divisor.hasPointerCapture(e.pointerId)) return;
    const r = palco.getBoundingClientRect();
    cortar(emPilha.matches ? (e.clientY - r.top) / r.height * 100 : (e.clientX - r.left) / r.width * 100);
  });
  divisor.addEventListener('lostpointercapture', function () { delete palco.dataset.arrastando; });
  divisor.addEventListener('keydown', function (e) {
    const passo = { ArrowLeft: -5, ArrowUp: -5, ArrowRight: 5, ArrowDown: 5 }[e.key];
    if (passo) { e.preventDefault(); cortar(corte + passo); }
  });
  cortar(50);

  return { abrir: abrir };

  // ---------- Dentro do iframe ----------
  function iniciarPainel() {
    const enviar = function (dados) { window.parent.postMessage(dados, '*'); };

    window.addEventListener('message', async function (e) {
      if (e.source !== window.parent || !e.data) return;
      if (e.data.leitor === 'abrir') {
        const arquivo = e.data.arquivo;
        if (arquivo.name.toLowerCase().endsWith('.leitor')) Backup.importar(arquivo);
        else abrirArquivo(arquivo);
      } else if (e.data.leitor === 'fechar?') {
        const docId = Grifos.docId();
        if (docId && Grifos.temRascunho(docId) && !confirm('Há texto do caderno não salvo. Fechar mesmo assim?')) return;
        const nota = document.querySelector('.editor-nota[open] textarea');
        if (nota && nota.value.trim() && !confirm('Há uma nota em edição. Fechar mesmo assim?')) return;
        enviar({ leitor: 'fechar' });
      }
    });
    ['pointerdown', 'focusin'].forEach(function (tipo) {
      document.addEventListener(tipo, function () { enviar({ leitor: 'foco' }); });
    });
    enviar({ leitor: 'pronto' });

    return {
      abrir: function (arquivos) { enviar({ leitor: 'arquivos', arquivos: Array.from(arquivos) }); },
      aberto: function (nome) { enviar({ leitor: 'aberto', nome: nome }); },
      desistir: function () { enviar({ leitor: 'fechar' }); }
    };
  }
})();
