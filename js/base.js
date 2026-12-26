(function () {
  'use strict';
  const CHAVE = 'planoEstudos:v1';
  const App = window.App = { templates: {} };

  App.el = function (tag, props, ...filhos) {
    const no = document.createElement(tag);
    for (const [nome, valor] of Object.entries(props || {})) {
      if (valor == null || valor === false || nome === 'innerHTML') continue;
      if (nome.startsWith('on')) no.addEventListener(nome.slice(2).toLowerCase(), valor);
      else if (nome === 'class') no.className = valor;
      else if (nome === 'text') no.textContent = valor;
      else if (nome === 'value') no.value = valor;
      else if (nome === 'dataset') Object.assign(no.dataset, valor);
      else no.setAttribute(nome, valor === true ? '' : valor);
    }
    no.append(...filhos.flat().filter((f) => f != null && f !== false));
    return no;
  };

  const vazio = () => ({ versao: 1, mapas: [], rascunhos: {} });
  let bloqueado = false; // evita sobrescrever dados que não puderam ser lidos

  App.dados = {
    ler() {
      let texto = null;
      try {
        texto = localStorage.getItem(CHAVE);
        if (!texto) return vazio();
        const d = JSON.parse(texto);
        if (!d || !Array.isArray(d.mapas)) throw new Error('formato');
        return Object.assign(vazio(), d);
      } catch (erro) {
        try {
          if (texto) localStorage.setItem(CHAVE + ':corrompido', texto);
          else bloqueado = true;
        } catch (e) { bloqueado = true; }
        App.aviso('Não foi possível ler os dados salvos.');
        return vazio();
      }
    },
    salvar(dados) {
      try {
        if (bloqueado) throw new Error('bloqueado');
        localStorage.setItem(CHAVE, JSON.stringify(dados));
        return true;
      } catch (erro) {
        App.aviso('Não foi possível salvar neste navegador.');
        return false;
      }
    }
  };

  App.montarPrompt = (modelo, valores) =>
    modelo.replace(/\{\{(\w+)\}\}/g, (marcador, chave) => {
      if (!Object.prototype.hasOwnProperty.call(valores, chave)) return marcador;
      return String(valores[chave] ?? '').trim() || 'não informado';
    });

  function copiarManual(texto) {
    const area = App.el('textarea', { value: texto, readonly: true });
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    area.remove();
    return ok;
  }

  App.copiar = async function (texto) {
    let ok = false;
    try { await navigator.clipboard.writeText(texto); ok = true; }
    catch (e) { ok = copiarManual(texto); }
    App.aviso(ok ? 'Copiado.' : 'Não deu para copiar. Selecione o texto e use Ctrl+C.');
    return ok;
  };

  App.baixar = function (nome, conteudo, tipo = 'text/plain;charset=utf-8') {
    const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    const link = App.el('a', { href: url, download: nome });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  let relogio;
  App.aviso = function (mensagem) {
    const caixa = document.getElementById('aviso');
    caixa.textContent = mensagem;
    clearTimeout(relogio);
    relogio = setTimeout(() => { caixa.textContent = ''; }, 3500);
  };

  const telas = {};
  App.rotas = {
    registrar(nome, ganchos) { telas[nome] = Object.assign({ iniciada: false }, ganchos); }
  };

  function navegar(evento) {
    // âncoras comuns (ex.: "pular para o conteúdo") não são rotas
    if (evento && location.hash && !location.hash.startsWith('#/')) return;
    let nome = location.hash.slice(2);
    if (!['mapa', 'conteudo', 'referencias'].includes(nome)) nome = 'mapa';
    document.body.dataset.tema = nome;
    document.querySelectorAll('[data-tela]').forEach((s) => { s.hidden = s.dataset.tela !== nome; });
    document.querySelectorAll('.barra a').forEach((a) => {
      if (a.hash === '#/' + nome) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const secao = document.querySelector(`[data-tela="${nome}"]`);
    const tela = telas[nome];
    if (tela) {
      if (!tela.iniciada) { tela.iniciada = true; tela.iniciar?.(secao); }
      tela.aoEntrar?.(secao);
    }
    if (evento) secao.querySelector('h1').focus();
  }

  window.addEventListener('hashchange', navegar);
  document.addEventListener('DOMContentLoaded', () => navegar());
})();
