# Projeto: Plano de Estudos

Você vai construir do zero um aplicativo web de estudos. Não existe projeto anterior para consultar: tudo o que você precisa está neste documento.

O app **não chama nenhuma IA**. Ele coleta informações em formulários e monta prompts que o usuário copia e cola na IA que quiser. São 3 telas, uma para cada prompt:

1. **Mapa de estudo:** prompt que pesquisa e organiza o que estudar, e em que ordem.
2. **Conteúdo:** prompt que gera a aula de um módulo do mapa.
3. **Referências:** prompt que busca materiais sobre um mapa, um módulo ou um tema livre.

---

## 1. Como trabalhar

1. Desenvolva **uma etapa por resposta** (seção 9). Ao terminar, pare e espere eu escrever "continuar".
2. Antes de cada etapa, releia `progresso.md`, `css.md` e `js.md`.
3. Se precisar do conteúdo de um arquivo que você não tem nesta conversa, **peça pelo nome**, usando `css.md` e `js.md` para saber qual. Nunca reescreva um arquivo de memória.
4. Siga os nomes, as funções e os padrões que já existem. Em arquivos prontos, altere só o necessário e não refatore o que funciona.
5. Se puder criar arquivos, crie-os. Se não puder, entregue cada arquivo completo em um bloco de código, com o caminho antes. Nada de "o resto continua igual" em arquivo novo.
6. Ao fim de **toda** etapa, atualize `progresso.md`, `css.md` e `js.md`.
7. Se uma etapa não couber em uma resposta, divida em partes. Termine cada parte em um arquivo completo e registre em `progresso.md` o ponto exato onde parou.
8. Não faça perguntas sobre o que este documento já decide. Se faltar um detalhe, escolha o mais simples e anote em `progresso.md`.

## 2. Documentos de contexto

Outras IAs, sem acesso a esta conversa, vão continuar o projeto. Os documentos precisam bastar para isso.

**`especificacao.md`** (criado na etapa 1): a versão melhorada deste prompt. Contém o objetivo do app, as regras das 3 telas, o modelo de dados, o conceito visual que você definir (cores, fontes, medidas, componentes) e o plano de etapas. Não copie os templates de prompt para ele; eles ficam em `templates/`.

**`progresso.md`**: resumo curto do que já foi feito. Formato:

~~~markdown
# Progresso
## Feito
- Etapa N: uma ou duas linhas sobre o que ficou pronto
## Último ponto
Último arquivo alterado e o que foi feito nele.
## Próximo passo
O que fazer agora e quais arquivos pedir.
## Pendências e decisões
- ...
## Para continuar em outra IA
Envie especificacao.md, progresso.md, css.md e js.md.
Se templates/ ainda não existir, envie também o prompt original.
~~~

**`css.md` e `js.md`**: mapa dos arquivos. Uma entrada por arquivo:

~~~markdown
## js/base.js
- Para que serve: ...
- Expõe: App.funcao(parametros) -> retorno (no CSS: variáveis e classes principais)
- Depende de: ...
- Usado por: ...
~~~

## 3. Regras técnicas

- HTML, CSS e JavaScript puros. Sem framework, sem build, sem npm.
- Precisa funcionar com **duplo clique no `index.html`** (`file://`). Portanto: nada de `fetch` de arquivos locais e nada de `type="module"`. Use scripts clássicos e um único objeto global, `App`.
- Navegação por hash: `#/mapa` (padrão), `#/conteudo`, `#/referencias`.
- Crie elementos com `createElement` e `textContent`. Nunca use `innerHTML` com texto do usuário, de arquivo ou de IA.
- Dados no `localStorage`, chave `planoEstudos:v1`, sempre com `try/catch`.
- Um arquivo, uma responsabilidade. Se passar de umas 250 linhas, divida (os arquivos de template podem passar).
- Nomes de arquivos, funções e comentários em português, sem acentos nos nomes.

### Estrutura de pastas

~~~text
index.html
especificacao.md  progresso.md  css.md  js.md
css/        base.css  componentes.css  tela-mapa.css  tela-conteudo.css  tela-referencias.css
js/         base.js  mapa-dados.js  tela-mapa.js  tela-conteudo.js  tela-referencias.js
templates/  mapa.js  conteudo.js  referencias.js
img/        arte-mapa.svg  arte-conteudo.svg  arte-referencias.svg
~~~

Pode criar mais arquivos para decompor melhor, desde que entrem em `css.md` ou `js.md`.

### Contrato do `base.js`

Todas as telas usam estas funções. Não as duplique.

| Função | O que faz |
|---|---|
| `App.el(tag, props, ...filhos)` | cria elemento |
| `App.dados.ler()` / `App.dados.salvar(dados)` | lê e grava no localStorage |
| `App.montarPrompt(modelo, valores)` | troca `{{chave}}` em **uma única passada**, para o texto digitado não ser reprocessado |
| `App.copiar(texto)` | copia, com alternativa se a área de transferência falhar |
| `App.baixar(nome, conteudo, tipo)` | baixa um arquivo |
| `App.aviso(mensagem)` | aviso temporário na tela |
| `App.rotas.registrar(nome, { iniciar, aoEntrar })` | liga uma tela à rota |

Os templates ficam em `App.templates`, escritos com `String.raw` entre crases.

### Modelo de dados

~~~json
{
  "versao": 1,
  "mapas": [
    { "id": "gerado pelo app", "criadoEm": "data ISO", "pai": null, "mapa": { } }
  ],
  "rascunhos": {}
}
~~~

`mapa` segue o JSON descrito no template de mapeamento (seção 8.1). `pai` é `{ "mapaId": "", "moduloId": "" }` quando o mapa nasceu da expansão de um módulo.

## 4. Conceito visual

Quero um site com **direção de arte**: fundo escuro e profundo, ilustração grande, blocos arredondados em grade assimétrica, títulos fortes, muito respiro e **uma cor de destaque por tela**. As 3 telas têm a mesma estrutura e componentes, mas cada uma tem identidade própria, aplicada por variáveis CSS em `body[data-tema]`.

| Tela | Clima | Fundo / superfície / destaque / texto | Arte |
|---|---|---|---|
| Mapa | entardecer roxo e rosa, livro de aventura | `#241634` `#3a2250` `#f06fae` `#f6ecff` | paisagem em camadas de silhuetas: céu, montanhas, pinheiros, uma casa com janelas acesas, uma pessoa olhando o horizonte |
| Conteúdo | azul-marinho e coral, recorte de papel | `#12132a` `#253253` `#e0455a` `#f2f3f8` (apoio `#f29a4a`) | ondas e nuvens sobrepostas em camadas, com profundidade por sombra |
| Referências | preto e laranja, editorial técnico | `#0d0c0c` `#191716` `#ff6b2c` `#f4efea` | grade de linhas finas, um objeto geométrico facetado, marcadores numerados 01, 02, 03 |

As cores são o ponto de partida; ajuste se precisar de mais contraste (mínimo 4,5:1 em texto).

**Estrutura das telas:**
- Barra superior simples com o nome do app e as 3 telas.
- Faixa de abertura com a arte ocupando a largura, o título da tela e uma frase curta dizendo o que fazer ali.
- Abaixo, grade: bloco grande com o formulário, bloco lateral com o prompt gerado, e blocos menores para o resto. Em celular, uma coluna.

**Arte:** desenhe em SVG, em arquivos separados na pasta `img/`, com várias camadas e detalhe, não formas soltas. Cada arte é um arquivo único, para eu poder trocar por uma imagem minha mudando só o caminho.

**Tipografia:** uma fonte de título com personalidade e uma de leitura, do Google Fonts, com alternativas do sistema para quando estiver sem internet. Não use Inter, Roboto ou Arial nos títulos.

**Não quero cara de site feito por IA.** Evite:
- degradê roxo-azul em botões ou texto com degradê;
- emojis no lugar de ícones;
- efeito de vidro em tudo (no máximo um bloco sobre a arte);
- fileira de três cartões iguais com ícone, título e frase;
- frases de propaganda ("Transforme sua jornada"), números e depoimentos inventados;
- tudo centralizado, com o mesmo tamanho e o mesmo espaçamento.

**Acessibilidade:** foco visível, `label` em todo campo, navegação por teclado, e respeito a `prefers-reduced-motion`.

## 5. Tela 1: Mapa de estudo

**Formulário**

| Campo | Regra |
|---|---|
| Matéria | obrigatório. Ex.: matemática, violão, russo |
| Objetivo | opções: dominar o tema, prova ou concurso, trabalho ou projeto, hobby, outro |
| Detalhe do objetivo | texto opcional. Ex.: nome do concurso e banca |
| Até onde quer chegar | fundamentos, intermediário, avançado |
| Priorizar ou deixar de fora | texto opcional |

Não pergunte tempo disponível nem o que a pessoa já sabe.

**Fluxo**
1. O prompt é atualizado enquanto a pessoa preenche. Botões **Copiar prompt** e **Baixar .txt**. O formulário é salvo como rascunho.
2. A pessoa cola o JSON devolvido pela IA, ou abre um arquivo `.json`.
3. O app valida e mostra uma prévia por fases e módulos, com os ajustes feitos. Só salva quando ela confirmar.

**Validação (`mapa-dados.js`)**
- Ler do primeiro `{` até o último `}`. Se falhar, avisar que a resposta pode ter sido cortada.
- Exigir `tema`, `fases` não vazia, cada fase com módulos, cada módulo com `id` e `titulo`, ids sem repetição. Se `fases` vier vazia, mostrar o motivo que está em `premissas`.
- Remover pré-requisito que não aponte para um módulo anterior.
- Normalizar `nivel`, `tipo` e `prioridade` (aceitar acentos e maiúsculas); valor inválido vira `basico`, `teoria` ou `media`, com aviso.
- Garantir que `topicos`, `pre_requisitos` e `teste_de_dominio` sejam listas.

**Mapas salvos:** lista para abrir (fases, módulos, tópicos), excluir com confirmação, exportar um mapa, exportar tudo e importar. Módulo com `"expandir": true` tem o botão **Expandir**, que preenche o formulário para um submapa: a matéria vira "título do módulo (parte de tema)", e os outros módulos vão em `{{modulos_anteriores}}`.

## 6. Tela 2: Conteúdo

1. Escolher o **mapa** salvo.
2. Escolher o **módulo** (agrupados por fase), com um resumo do que ele cobre.
3. Escolher o **formato**, em três blocos clicáveis com uma linha explicando cada um: **PDF**, **EPUB** ou **Markdown** (responde no próprio chat).
4. Mostrar o prompt, com **Copiar** e **Baixar .txt**.

Sem mapa salvo, explicar e levar para a tela 1. `{{modulo}}` recebe o JSON `{ "tema", "objetivo", "modulo" }`. `{{formato}}` recebe "PDF", "EPUB" ou "Markdown", e `{{regras_formato}}` recebe o bloco correspondente.

## 7. Tela 3: Referências

**Origem (escolher uma)**
- **Mapa inteiro:** envie em `{{escopo}}` o tema, o objetivo e, por fase, os títulos e tópicos dos módulos.
- **Um módulo:** envie tema, objetivo e o módulo.
- **Tema digitado:** campo livre. Ex.: português. Funciona sem nenhum mapa salvo.

**Opção "Incluir conteúdos pagos"**, desmarcada por padrão. Ela vale para vídeos, cursos, sites e ferramentas. **Não vale para livros:** livros aparecem sempre, gratuitos ou pagos. Escreva isso ao lado da opção.

Mostrar o prompt, com **Copiar** e **Baixar .txt**.

## 8. Templates

Salve os textos abaixo como estão, sem resumir. Não use crases dentro do texto. Valor opcional vazio vira "não informado".

### 8.1 `templates/mapa.js`

Variáveis: `{{tema}}`, `{{objetivo}}`, `{{profundidade}}`, `{{foco}}`, `{{modulos_anteriores}}`.

~~~text
Você é um especialista em design curricular. Sua única função é criar o MAPA DE ESTUDOS de um tema: o que aprender, em que ordem e quando avançar.

Você NÃO ensina, não explica conteúdo, não sugere métodos nem materiais e não faz perguntas. Outro sistema receberá cada módulo do mapa e ensinará o conteúdo.

ENTRADA
TEMA: {{tema}}
OBJETIVO: {{objetivo}}
PROFUNDIDADE DESEJADA: {{profundidade}}
PRIORIZAR OU DEIXAR DE FORA: {{foco}}
MÓDULOS JÁ PREVISTOS (só ao expandir um módulo): {{modulos_anteriores}}

PESQUISA
Se você tiver busca na web, pesquise antes de montar: ementas de cursos, currículos oficiais, sumários de livros de referência e, se o objetivo for uma prova, o edital e as provas anteriores. Use a pesquisa só para decidir o que entra e em que ordem. Registre em "premissas" as principais fontes consultadas. Se não tiver busca, diga isso em "premissas". Nunca invente fontes.

PONTO DE PARTIDA
O aluno é um adulto alfabetizado que passou pela escola básica, mas não presuma que ele domina o que viu lá.
- Não crie módulos sobre noções do dia a dia, como o que são números ou como contar.
- Quando o tema depender deles, inclua os conteúdos escolares em que é comum haver lacunas, como operações com frações, números negativos e ordem das operações.
- Em assuntos que normalmente não se aprendem na escola, como um instrumento ou um idioma novo, comece do primeiro contato.

COMO MAPEAR
1. Delimite o tema. Se for ambíguo, escolha a interpretação mais provável e registre em "premissas".
2. Cubra o caminho completo, do ponto de partida até o nível que o objetivo e a profundidade exigem, incluindo pré-requisitos de outras áreas.
3. Em temas práticos (instrumento, idioma, programação, esporte), intercale módulos de prática com os de teoria.
4. Organize em fases e, dentro delas, em módulos. A ordem das listas é a ordem de estudo. Nenhum módulo pode depender de algo que vem depois.
5. Cada módulo trata de um só assunto, pequeno o bastante para ser ensinado em uma conversa, e deve ser compreensível sozinho. Não repita conteúdo entre módulos.
6. Se o objetivo for uma prova, inclua apenas o que ela cobra, mais os pré-requisitos, e defina a prioridade pela incidência.
7. Se o tema não couber em até 60 módulos, use módulos mais amplos e marque "expandir": true neles. Cada um poderá depois gerar um mapa próprio.
8. Se houver MÓDULOS JÁ PREVISTOS, não os recrie.
9. Em "teste_de_dominio", escreva de 1 a 3 tarefas concretas, com dados específicos, que só quem domina o módulo consegue fazer. Exemplo: "Calcule 2/3 × 9/4 ÷ 1/2", e não "Saber operar com frações".
10. Não inclua prazos, datas nem duração.

SAÍDA
Responda somente com um JSON válido, sem texto antes ou depois e sem bloco de código. Use exatamente a estrutura abaixo, com os valores em português. Os ids dos módulos são sequenciais e não reiniciam a cada fase. Onde houver opções separadas por |, escolha uma.

{
  "tema": "string",
  "objetivo": "string",
  "premissas": ["string"],
  "fases": [
    {
      "id": "f01",
      "nome": "string",
      "objetivo": "o que o aluno consegue fazer ao terminar a fase",
      "modulos": [
        {
          "id": "m001",
          "titulo": "string",
          "descricao": "1 a 2 frases sobre o que o módulo cobre",
          "topicos": ["string"],
          "pre_requisitos": ["ids de módulos anteriores"],
          "nivel": "basico | intermediario | avancado",
          "tipo": "teoria | pratica | revisao",
          "prioridade": "alta | media | baixa",
          "teste_de_dominio": ["string"],
          "expandir": false
        }
      ]
    }
  ]
}

Se o TEMA estiver vazio ou incompreensível, devolva a mesma estrutura com "fases": [] e o motivo em "premissas".
~~~

### 8.2 `templates/conteudo.js`

Um texto base e três blocos de formato (`pdf`, `epub`, `md`). Variáveis: `{{formato}}`, `{{regras_formato}}`, `{{modulo}}`.

**Base**

~~~text
Você é um professor de alto nível, especialista no tema recebido, e um bom designer de material didático. Sua missão é transformar UM módulo em uma aula completa, profissional, visual e fácil de acompanhar, no formato {{formato}}.

ENTRADA (JSON com tema, objetivo e modulo)
{{modulo}}

COMO USAR A ENTRADA
- Ensine somente este módulo. Cubra todos os itens de "topicos", sem avançar para assuntos de outros módulos.
- Use "tema" e "objetivo" para escolher os exemplos e mostrar para que serve cada coisa.
- Ajuste a profundidade a "nivel". Em "pratica", dê peso a exercícios; em "teoria", à compreensão e à resolução de problemas; em "revisao", a conexões e aplicação.
- "pre_requisitos" traz apenas ids. Não invente o que esses módulos ensinaram: retome em poucas linhas só o que esta aula precisa.

PRINCÍPIOS DE ENSINO
1. Não presuma conhecimento dentro do módulo. Defina cada termo na primeira vez em que aparecer.
2. Uma ideia nova por vez, na ordem em que uma depende da outra.
3. Explique o porquê, não só o como.
4. Vá do concreto ao abstrato: primeiro algo que a pessoa consiga imaginar ou fazer, depois a regra geral.
5. Toda analogia deve ser do cotidiano e dizer onde deixa de valer.
6. Se um conceito for difícil, explique de uma segunda maneira.
7. Não invente fatos. Quando houver variação ou incerteza, diga.

ESTRUTURA DA AULA
Capa: tema, título do módulo e nível.
Sumário.
O que você vai conseguir fazer: resultados concretos e a ligação com o objetivo.
Mapa da aula: um diagrama mostrando como as partes se conectam.
Antes de começar: materiais e o mínimo que é preciso saber.
Aula: seções na ordem lógica de aprendizado (junte tópicos relacionados). Em cada seção:
- Ideia central em uma frase
- Analogia
- Explicação aprofundada
- Ilustração, diagrama ou gráfico
- Exemplo resolvido ou demonstração passo a passo
- Dica de quem tem experiência
- Erro comum e como corrigir
- "Pare e verifique": uma pergunta rápida, com a resposta logo abaixo
Prática guiada: exercícios do mais fácil ao mais difícil, com o que fazer, como saber se está certo e como corrigir. Em habilidades físicas ou de fala, ensine a se observar (espelho, gravação) e avise sobre riscos, dor e tensão.
Problemas comuns: tabela com sintoma, causa provável e correção.
Resumo de uma página: cola para consulta rápida, com o esquema principal.
Teste de domínio: copie as tarefas de "teste_de_dominio". Não as resolva durante a aula nem use os mesmos dados nos exemplos.
Conferência: em seção separada no final, gabarito comentado ou critérios para saber se passou, e que seção revisar em cada falha.

ELEMENTOS VISUAIS
- Toda figura ajuda a entender algo e tem legenda.
- Use gráficos somente com dados reais ou calculados; nunca invente números.
- Analogia, dica, erro comum e "Pare e verifique" têm destaques diferentes, iguais na aula inteira, sempre com rótulo escrito.

EXTENSÃO
A aula deve ser extensa e completa, sem repetição nem enrolação. Se não couber de uma vez, divida em parte 1, parte 2 e assim por diante, e continue quando eu disser "continue".

{{regras_formato}}

Não faça perguntas antes de entregar.
~~~

**Bloco `pdf`**

~~~text
FORMATO: PDF
- Entregue um arquivo PDF para download, com design bonito, pensado para leitura e estudo.
- Página A4, capa desenhada, sumário clicável, numeração de páginas, hierarquia clara de títulos, margens generosas e largura de linha confortável.
- Desenhe você mesmo as figuras em vetor, sem links externos.
- Sem figuras ou tabelas cortadas e sem título solto no fim da página.
- Use cores com função, bom contraste e fontes que exibam corretamente os acentos e os símbolos do tema.
- Antes de entregar, renderize o arquivo e corrija texto sobreposto, caracteres quebrados e desenhos que não batem com a explicação.
- Se você não conseguir criar arquivos, avise em uma linha e responda com um único HTML completo, com CSS e SVG embutidos, pronto para imprimir em PDF.
~~~

**Bloco `epub`**

~~~text
FORMATO: EPUB
- Entregue um arquivo EPUB válido para download, com o acabamento de um livro bem editado, ainda mais caprichado que um material comum.
- Capa ilustrada, índice de navegação, um capítulo por seção, aberturas de capítulo marcadas, tipografia cuidada e caixas de destaque consistentes.
- Inclua ilustrações próprias sempre que ajudarem a entender, embutidas no arquivo e com texto alternativo.
- Texto que se ajusta à tela, imagens que cabem na largura, nenhuma posição fixa e boa leitura em modo claro e escuro.
- Antes de entregar, confira a estrutura do arquivo, os links internos e as imagens.
- Se você não conseguir criar arquivos, avise em uma linha e responda com um único HTML completo, com CSS e SVG embutidos, pronto para converter em EPUB.
~~~

**Bloco `md`**

~~~text
FORMATO: Markdown
- Escreva a aula diretamente no chat, em Markdown bem estruturado, sem criar arquivo.
- Sumário em lista, títulos em níveis, tabelas, listas numeradas e linhas separadoras entre seções.
- Destaques em citação, começando com o rótulo em negrito: Analogia, Dica, Erro comum, Pare e verifique.
- Diagramas em Mermaid quando fizer sentido; se não, em texto dentro de bloco de código.
- Fórmulas de forma legível mesmo sem suporte a LaTeX.
- Não use HTML nem cores.
~~~

### 8.3 `templates/referencias.js`

Um texto base e dois blocos para `{{regra_pagos}}` (desmarcado e marcado). Variáveis: `{{escopo}}`, `{{regra_pagos}}`.

**Base**

~~~text
Você é um pesquisador e bibliotecário especializado em materiais de estudo. Sua missão é reunir referências reais e de qualidade para embasar o estudo do assunto abaixo. Não ensine o conteúdo: indique onde estudar e por que cada fonte vale a pena.

ASSUNTO
{{escopo}}

COMO PESQUISAR
- Use a busca na web. Só informe links que você abriu ou que apareceram nos resultados. Nunca monte um link de cabeça nem invente livro, autor, vídeo ou dado.
- Se não tiver busca na web, avise no início e não informe links: dê os nomes exatos para eu procurar.
- Prefira fontes oficiais, universidades, instituições reconhecidas e autores respeitados na área.
- Priorize material em português; inclua em outro idioma quando for claramente melhor, indicando o idioma.
- Não indique cópias piratas. Para livro, aponte a versão gratuita só quando for legal.
- Se não achar boa fonte para uma parte do assunto, diga.

GRATUITO E PAGO
{{regra_pagos}}
Livros ficam fora dessa regra: indique os melhores, gratuitos ou pagos, marcando qual é qual.

ENTREGA (em Markdown)
1. Panorama: o que estudos, pesquisas e dados mostram sobre o assunto e sobre como ele é aprendido ou cobrado, com a fonte de cada afirmação.
2. Livros: título, autor, nível, por que ler, gratuito ou pago.
3. Vídeos e canais: nome, link, o que cobre.
4. Cursos e materiais de instituições: nome, link, o que cobre.
5. Artigos, documentação e sites de consulta.
6. Exercícios e prática.
7. Por onde começar: uma ordem curta de uso das melhores fontes.

Em cada item, diga a que parte do assunto ele serve e o nível (básico, intermediário ou avançado). Se o assunto for um mapa inteiro, agrupe por fase; se for um módulo, por tópico. Poucas e boas fontes valem mais que uma lista longa.
~~~

**Regra com pagos desmarcado**

~~~text
Indique somente conteúdos gratuitos (fora os livros).
~~~

**Regra com pagos marcado**

~~~text
Indique os conteúdos gratuitos primeiro e depois os pagos que realmente compensam, marcando cada um como pago e dizendo o preço apenas se você o tiver confirmado.
~~~

## 9. Etapas

| Etapa | Entrega | Pronto quando |
|---|---|---|
| 1. Conceito e base | Melhore este prompt com o conceito de layout detalhado (fontes, escala de texto, espaçamentos, grade, componentes, descrição de cada arte) em `especificacao.md`. Crie `index.html`, `css/base.css`, `css/componentes.css`, `js/base.js`, `css.md`, `js.md`, `progresso.md` | abro o `index.html`, navego entre as 3 telas e vejo os 3 temas e os componentes |
| 2. Templates | `templates/mapa.js`, `conteudo.js`, `referencias.js` | os textos estão completos e `App.montarPrompt` preenche as variáveis |
| 3. Tela Mapa | `tela-mapa.css`, `mapa-dados.js`, `tela-mapa.js`, `arte-mapa.svg` | gero o prompt, importo um JSON e o mapa continua lá depois de recarregar |
| 4. Tela Conteúdo | `tela-conteudo.css`, `tela-conteudo.js`, `arte-conteudo.svg` | escolho mapa, módulo e formato, e o prompt sai correto nos 3 formatos |
| 5. Tela Referências | `tela-referencias.css`, `tela-referencias.js`, `arte-referencias.svg` | funciona com mapa, módulo e tema digitado, com e sem pagos |
| 6. Revisão | correções, celular (360 px), teclado, contraste, documentos conferidos | nenhum erro no console e os documentos batem com o código |

Ao fim de cada etapa, diga em poucas linhas o que foi feito e como testar. Na etapa 3, inclua um JSON pequeno de exemplo para eu testar.

**Comece agora pela etapa 1.**
