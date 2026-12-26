/* Provisório: mostra os componentes. Cada tela real substitui o seu registro. */
(function () {
  'use strict';
  const el = App.el;

  ['mapa', 'conteudo', 'referencias'].forEach((nome) => {
    App.rotas.registrar(nome, {
      iniciar(secao) {
        const saida = el('textarea', { class: 'saida', id: `saida-${nome}`, readonly: true, value: 'O prompt aparece aqui.' });
        secao.querySelector('.grade').append(
          el('div', { class: 'bloco bloco-principal' },
            el('h2', { text: 'Formulário' }),
            el('div', { class: 'campo' },
              el('label', { for: `campo-${nome}`, text: 'Campo de exemplo' }),
              el('input', { id: `campo-${nome}`, oninput: (e) => { saida.value = e.target.value; } }))),
          el('div', { class: 'bloco bloco-lateral' },
            el('h2', {}, el('label', { for: `saida-${nome}`, text: 'Prompt' })),
            saida,
            el('div', { class: 'acoes' },
              el('button', { class: 'botao', type: 'button', text: 'Copiar prompt', onclick: () => App.copiar(saida.value) }),
              el('button', { class: 'botao botao-secundario', type: 'button', text: 'Baixar .txt', onclick: () => App.baixar(`prompt-${nome}.txt`, saida.value) }))),
          el('div', { class: 'bloco bloco-menor' },
            el('fieldset', { class: 'opcoes' },
              el('legend', { text: 'Opções de exemplo' }),
              ['Primeira', 'Segunda'].map((t, i) =>
                el('label', { class: 'opcao' }, el('input', { type: 'radio', name: `op-${nome}`, checked: i === 0 }), t))))
        );
      }
    });
  });
})();
