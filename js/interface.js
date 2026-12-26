// Apresentação e estado da tela. Não toca no conteúdo do leitor nem no mecanismo de grifos.
const Interface = (function () {
  const CHAVE_PREFERENCIAS = 'leitor:preferencias:v1';
  const TEMAS = ['auto', 'claro', 'escuro'];
  const PASSOS = {
    texto: [0.875, 1, 1.125, 1.25, 1.5, 1.75],
    zoom: [0.75, 1, 1.25, 1.5, 2]
  };

  const raiz = document.documentElement;
  const corpo = document.body;
  const entrada = document.getElementById('arquivo');
  const leitor = document.getElementById('leitor');
  const aviso = document.getElementById('aviso');
  const botaoFechar = document.getElementById('fechar');
  const botoesAbrir = document.querySelectorAll('[data-abrir]');
  const nomeDocumento = document.getElementById('documento-nome');
  const rotuloFormato = document.getElementById('documento-formato');
  const barraProgresso = document.getElementById('progresso');
  const botaoAjustes = document.getElementById('ajustes-botao');
  const painelAjustes = document.getElementById('ajustes');

  const preferencias = { tema: 'auto', texto: 1, zoom: 1 };
  let formatoAtual = null;
  let posicao = { indice: 0, total: 0 };
  let quadroPendente = false;

  //#region Preferências
  function carregarPreferencias() {
    try {
      const salvas = JSON.parse(localStorage.getItem(CHAVE_PREFERENCIAS)) || {};
      if (TEMAS.includes(salvas.tema)) preferencias.tema = salvas.tema;
      if (PASSOS.texto.includes(salvas.texto)) preferencias.texto = salvas.texto;
      if (PASSOS.zoom.includes(salvas.zoom)) preferencias.zoom = salvas.zoom;
    } catch (erro) {
      console.error('Não foi possível ler as preferências', erro);
    }
  }

  function salvarPreferencias() {
    try {
      localStorage.setItem(CHAVE_PREFERENCIAS, JSON.stringify(preferencias));
    } catch (erro) {
      console.error('Não foi possível salvar as preferências', erro);
    }
  }

  function aplicarPreferencias() {
    if (preferencias.tema === 'auto') delete raiz.dataset.tema;
    else raiz.dataset.tema = preferencias.tema;

    raiz.style.setProperty('--escala-texto', preferencias.texto);
    raiz.style.setProperty('--zoom-pdf', preferencias.zoom);

    document.querySelectorAll('[data-tema]').forEach(function (botao) {
      botao.setAttribute('aria-pressed', String(botao.dataset.tema === preferencias.tema));
    });

    Object.keys(PASSOS).forEach(function (chave) {
      const lista = PASSOS[chave];
      const indice = lista.indexOf(preferencias[chave]);
      document.querySelector('[data-valor="' + chave + '"]').textContent = Math.round(preferencias[chave] * 100) + '%';
      document.querySelector('[data-ajuste="' + chave + '"][data-passo="-1"]').disabled = indice === 0;
      document.querySelector('[data-ajuste="' + chave + '"][data-passo="1"]').disabled = indice === lista.length - 1;
    });
  }

  function mudarPasso(chave, direcao) {
    const lista = PASSOS[chave];
    const indice = lista.indexOf(preferencias[chave]) + direcao;
    if (indice < 0 || indice >= lista.length) return;
    preferencias[chave] = lista[indice];
    salvarPreferencias();
    aplicarPreferencias();
    agendarProgresso();
  }

  function mudarTema(tema) {
    preferencias.tema = tema;
    salvarPreferencias();
    aplicarPreferencias();
  }
  //#endregion

  //#region Ajustes
  function alternarAjustes(abrir) {
    const aberto = abrir === undefined ? botaoAjustes.getAttribute('aria-expanded') !== 'true' : abrir;
    botaoAjustes.setAttribute('aria-expanded', String(aberto));
    painelAjustes.toggleAttribute('data-aberto', aberto);
  }

  function ajustesAbertos() {
    return painelAjustes.hasAttribute('data-aberto');
  }
  //#endregion

  //#region Progresso
  function atualizarProgresso() {
    quadroPendente = false;
    const alcance = raiz.scrollHeight - raiz.clientHeight;
    const fracao = alcance > 0 ? Math.min(1, window.scrollY / alcance) : 0;
    const total = posicao.total > 1 ? (posicao.indice + fracao) / posicao.total : fracao;
    const percentual = String(Math.round(total * 100));

    barraProgresso.style.setProperty('--progresso', total.toFixed(4));
    if (barraProgresso.getAttribute('aria-valuenow') !== percentual) {
      barraProgresso.setAttribute('aria-valuenow', percentual);
    }
  }

  function agendarProgresso() {
    if (quadroPendente) return;
    quadroPendente = true;
    requestAnimationFrame(atualizarProgresso);
  }

  function capitulo(indice, total) {
    posicao = { indice: indice, total: total };
    agendarProgresso();
  }
  //#endregion

  //#region Estado do documento
  function bloquear(bloqueado) {
    botaoFechar.disabled = bloqueado;
    botoesAbrir.forEach(function (botao) { botao.disabled = bloqueado; });
  }

  function carregando(nome, formato) {
    formatoAtual = formato;
    posicao = { indice: 0, total: 0 };
    aviso.hidden = true;
    bloquear(true);

    corpo.dataset.estado = 'leitura';
    corpo.dataset.formato = formato.chave;
    corpo.dataset.carregando = '';
    nomeDocumento.textContent = nome.replace(/\.[^.]+$/, '');
    nomeDocumento.title = nome;
    rotuloFormato.textContent = 'Abrindo…';

    window.scrollTo(0, 0);
    atualizarProgresso();
  }

  function pronto() {
    delete corpo.dataset.carregando;
    rotuloFormato.textContent = formatoAtual.rotulo;
    bloquear(false);
    leitor.focus({ preventScroll: true });
    agendarProgresso();
  }

  function fechar() {
    Grifos.fechar();
    leitor.textContent = '';
    entrada.value = '';
    alternarAjustes(false);
    bloquear(false);

    delete corpo.dataset.carregando;
    delete corpo.dataset.formato;
    corpo.dataset.estado = 'inicio';
    posicao = { indice: 0, total: 0 };

    window.scrollTo(0, 0);
    atualizarProgresso();
    document.querySelector('.folha-entrada [data-abrir]').focus({ preventScroll: true });
  }

  function erro(mensagem) {
    fechar();
    aviso.textContent = mensagem;
    aviso.hidden = false;
  }
  //#endregion

  //#region Arrastar e soltar
  function ehArquivo(evento) {
    return evento.dataTransfer && Array.from(evento.dataTransfer.types).includes('Files');
  }

  function iniciarArraste() {
    let profundidade = 0;
    const encerrar = function () {
      profundidade = 0;
      delete corpo.dataset.arrastando;
    };

    document.addEventListener('dragenter', function (e) {
      if (!ehArquivo(e) || entrada.disabled) return;
      e.preventDefault();
      profundidade++;
      corpo.dataset.arrastando = '';
    });

    document.addEventListener('dragleave', function (e) {
      if (!ehArquivo(e)) return;
      profundidade = Math.max(0, profundidade - 1);
      if (!profundidade) encerrar();
    });

    document.addEventListener('dragover', function (e) {
      if (ehArquivo(e)) e.preventDefault();
    });

    document.addEventListener('drop', function (e) {
      if (!ehArquivo(e)) return;
      e.preventDefault();
      encerrar();
      if (entrada.disabled || !e.dataTransfer.files.length) return;

      Mesa.abrir(e.dataTransfer.files);
    });
  }
  //#endregion

  //#region Inicialização
  function iniciar() {
    carregarPreferencias();
    aplicarPreferencias();

    botaoFechar.addEventListener('click', fechar);
    botoesAbrir.forEach(function (botao) {
      botao.addEventListener('click', function () { entrada.click(); });
    });

    botaoAjustes.addEventListener('click', function () { alternarAjustes(); });
    document.querySelectorAll('[data-tema]').forEach(function (botao) {
      botao.addEventListener('click', function () { mudarTema(botao.dataset.tema); });
    });
    document.querySelectorAll('[data-ajuste]').forEach(function (botao) {
      botao.addEventListener('click', function () {
        mudarPasso(botao.dataset.ajuste, Number(botao.dataset.passo));
      });
    });

    document.addEventListener('pointerdown', function (e) {
      if (ajustesAbertos() && !painelAjustes.contains(e.target) && !botaoAjustes.contains(e.target)) {
        alternarAjustes(false);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ajustesAbertos()) {
        alternarAjustes(false);
        botaoAjustes.focus();
      }
    });

    // tema e tamanho mudados em outro painel valem para todos
    window.addEventListener('storage', function (e) {
      if (e.key !== CHAVE_PREFERENCIAS) return;
      carregarPreferencias();
      aplicarPreferencias();
    });

    window.addEventListener('scroll', agendarProgresso, { passive: true });
    window.addEventListener('resize', agendarProgresso);
    new ResizeObserver(agendarProgresso).observe(leitor);

    iniciarArraste();
  }
  //#endregion

  iniciar();
  return { carregando: carregando, pronto: pronto, erro: erro, capitulo: capitulo };
})();
