# Mapa do JS
## js/base.js
- Para que serve: funções comuns, dados e rotas.
- Expõe: App.el(tag,props,...filhos)->Element; App.dados.ler()->dados; App.dados.salvar(dados)->boolean; App.montarPrompt(modelo,valores)->string; App.copiar(texto)->Promise<boolean>; App.baixar(nome,conteudo,tipo); App.aviso(msg); App.rotas.registrar(nome,{iniciar(secao),aoEntrar(secao)}); App.templates
- Depende de: #aviso, seções [data-tela], .barra a
- Usado por: todos

## js/demonstracao.js
- Para que serve: provisório, mostra os componentes nas 3 telas.
- Expõe: nada
- Depende de: js/base.js
- Usado por: index.html (remover o registro de cada tela nas etapas 3 a 5; apagar na 5)

## templates/mapa.js
- Para que serve: texto do prompt de mapa.
- Expõe: App.templates.mapa (string): {{tema}} {{objetivo}} {{profundidade}} {{foco}} {{modulos_anteriores}}
- Depende de: js/base.js
- Usado por: js/tela-mapa.js

## templates/conteudo.js
- Para que serve: texto do prompt de conteudo.
- Expõe: App.templates.conteudo.{base,pdf,epub,md}: {{formato}} {{regras_formato}} {{modulo}}
- Depende de: js/base.js
- Usado por: js/tela-conteudo.js

## templates/referencias.js
- Para que serve: texto do prompt de referencias.
- Expõe: App.templates.referencias.{base,semPagos,comPagos}: {{escopo}} {{regra_pagos}}
- Depende de: js/base.js
- Usado por: js/tela-referencias.js
