# Plano de Estudos: especificação

## Objetivo
App web que coleta dados em formulários e monta prompts para o usuário colar na IA que quiser. Não chama IA.

## Regras técnicas
- HTML, CSS e JS puros; abre por duplo clique (`file://`): sem fetch local, sem `type="module"`; objeto global `App`.
- Rotas: `#/mapa` (padrão), `#/conteudo`, `#/referencias`.
- DOM com `createElement`/`textContent`; nunca `innerHTML` com texto de usuário, arquivo ou IA.
- `localStorage`, chave `planoEstudos:v1`, com `try/catch`.
- Um arquivo, uma responsabilidade, até ~250 linhas (templates podem passar). Nomes em português, sem acentos.
- Funções do `base.js`: el, dados.ler/salvar, montarPrompt (passada única, vazio = "não informado"), copiar, baixar, aviso, rotas.registrar(nome,{iniciar,aoEntrar}).
- Templates em `App.templates`, com `String.raw`.

## Modelo de dados
`{ "versao":1, "mapas":[{ "id","criadoEm","pai":null|{"mapaId","moduloId"},"mapa":{} }], "rascunhos":{} }`
`mapa`: {tema, objetivo, premissas[], fases:[{id,nome,objetivo,modulos:[{id,titulo,descricao,topicos[],pre_requisitos[],nivel(basico|intermediario|avancado),tipo(teoria|pratica|revisao),prioridade(alta|media|baixa),teste_de_dominio[],expandir}]}]}

## Tela Mapa
Campos: Matéria (obrigatório); Objetivo (dominar o tema, prova ou concurso, trabalho ou projeto, hobby, outro); Detalhe do objetivo (opcional); Até onde (fundamentos, intermediário, avançado); Priorizar ou deixar de fora (opcional). Não perguntar tempo nem conhecimento prévio.
Prompt atualiza ao digitar; Copiar e Baixar .txt; formulário salvo como rascunho. Colar JSON ou abrir `.json`; validar, mostrar prévia por fases com ajustes; salvar só após confirmação.
Validação (`mapa-dados.js`): ler do primeiro `{` ao último `}` (falhou: avisar resposta cortada); exigir tema, fases não vazia (se vazia, mostrar premissas), módulos com id único e titulo; remover pré-requisito que não aponte para módulo anterior; normalizar nivel/tipo/prioridade (aceita acentos e maiúsculas; inválido vira basico/teoria/media com aviso); topicos, pre_requisitos, teste_de_dominio sempre listas.
Mapas salvos: abrir, excluir com confirmação, exportar um, exportar tudo, importar. `expandir:true` tem botão Expandir: matéria "título do módulo (parte de tema)", outros módulos em `{{modulos_anteriores}}`.

## Tela Conteúdo
Mapa salvo → módulo (agrupado por fase, com resumo) → formato em 3 blocos clicáveis com uma linha cada (PDF, EPUB, Markdown no chat) → prompt com Copiar e Baixar. Sem mapa: explicar e levar à tela Mapa. `{{modulo}}` = JSON {tema,objetivo,modulo}; `{{formato}}` = PDF|EPUB|Markdown; `{{regras_formato}}` = bloco do formato.

## Tela Referências
Origem: mapa inteiro (tema, objetivo, por fase títulos e tópicos), um módulo (tema, objetivo, módulo) ou tema digitado (funciona sem mapa), em `{{escopo}}`. Opção "Incluir conteúdos pagos" desmarcada; ao lado: "Vale para vídeos, cursos, sites e ferramentas. Livros aparecem sempre, gratuitos ou pagos." Prompt com Copiar e Baixar.

## Conceito visual
Direção de arte com fundo escuro, ilustração grande, grade assimétrica, respiro, um destaque por tela (`body[data-tema]`).

| Tema | fundo | superfície | destaque | texto |
|---|---|---|---|---|
| mapa | #241634 | #3a2250 | #f06fae | #f6ecff |
| conteudo | #12132a | #253253 | #ec5a6e (apoio #f29a4a) | #f2f3f8 |
| referencias | #0d0c0c | #191716 | #ff6b2c | #f4efea |

- Fontes: títulos "Bricolage Grotesque" 800 (alt. Trebuchet MS); leitura "Atkinson Hyperlegible" (alt. Verdana).
- Escala: 0.875 / 1 / 1.25 / 1.563 / clamp(2.4rem,7vw,4.5rem).
- Espaços: 8, 16, 24, 40, 64 px.
- Grade: 12 colunas, máx. 1140px; formulário 7, prompt 5 (2 linhas), auxiliares 7 ou menos. Até 760px, uma coluna.
- Componentes: barra, abertura, bloco, campo, botao (principal/secundario), saida (prompt), opcao (bloco clicável), aviso. Raios: blocos 28px (um canto 6px), campos 10px, botões 999px.
- Abertura: arte em largura total (min 320px), título embaixo à esquerda.

### Artes (SVG, um arquivo cada, 1600x600)
- arte-mapa: céu de entardecer, 3 cadeias de montanhas, pinheiros, casa com janelas acesas, pessoa olhando o horizonte.
- arte-conteudo: ondas e nuvens de papel em camadas, profundidade por sombra, coral e laranja sobre marinho.
- arte-referencias: grade de linhas finas, sólido facetado laranja, marcadores 01, 02, 03.

## Acessibilidade
Foco visível, `label` em todo campo, teclado, `prefers-reduced-motion`, contraste mínimo 4,5:1.

## Não fazer
Degradê roxo-azul em botão/texto, emojis como ícone, vidro em tudo (máx. um bloco), três cartões iguais, frases de propaganda, números/depoimentos inventados, tudo centralizado e igual.

## Etapas
1. Base (spec, index, base.css, componentes.css, base.js, docs). Pronto: navega nas 3 telas com 3 temas.
2. templates/mapa.js, conteudo.js, referencias.js (textos exatos do prompt original, sem resumir).
3. tela-mapa.css, mapa-dados.js, tela-mapa.js, arte-mapa.svg (+ JSON de exemplo).
4. tela-conteudo.css, tela-conteudo.js, arte-conteudo.svg.
5. tela-referencias.css, tela-referencias.js, arte-referencias.svg.
6. Revisão: 360px, teclado, contraste, console, documentos.
