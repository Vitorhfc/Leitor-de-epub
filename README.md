# Leitor de EPUB

Um leitor de livros digitais (`.epub`) que roda inteiro no navegador. Não precisa de servidor, cadastro nem instalação: é só abrir a página e soltar o arquivo.

## Funcionalidades

- **Abre arquivos `.epub`** por arrastar e soltar ou pelo seletor de arquivos (EPUB 2 e EPUB 3, sem DRM).
- **Dois modos de leitura:** páginas (com uma ou duas colunas, conforme a largura da tela) ou rolagem contínua.
- **Efeitos ao virar a página:** deslizar, virar, fade ou nenhum. O efeito respeita a preferência do sistema por menos animações.
- **Aparência ajustável:** três temas (papel, sépia e noite), fonte serifada ou sem serifa e tamanho do texto de 80% a 160%.
- **Sumário** do livro, usando o `nav` do EPUB 3 ou o `toc.ncx` do EPUB 2.
- **Retoma de onde você parou:** a posição de leitura e as preferências ficam salvas no navegador.
- **Navegação por toque, teclado e clique:** toque nas laterais ou use as setas para virar a página, e toque no centro para esconder as barras.

## Como usar

1. Abra o `index.html` no navegador.
2. Arraste um arquivo `.epub` para a área indicada, ou clique nela para escolher o arquivo.
3. Use as setas do teclado, o toque nas laterais da tela ou o gesto de deslizar para navegar.
4. Abra o botão **Aa** para mudar tema, fonte, tamanho do texto, modo de leitura e efeito de página.

Para rodar com um servidor local:

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

> A biblioteca JSZip é carregada de um CDN, então é preciso estar conectado à internet na primeira abertura.

## Publicando no GitHub Pages

1. Envie os arquivos para um repositório.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. O leitor ficará disponível em `https://seu-usuario.github.io/nome-do-repositorio/`.

## Estrutura do projeto

```
.
├── index.html   # estrutura da página (biblioteca, leitor e painéis)
├── style.css    # estilos da interface
├── script.js    # toda a lógica do leitor
└── README.md
```

## Como funciona

- **Leitura do arquivo:** um EPUB é um arquivo zip. O [JSZip](https://stuk.github.io/jszip/) abre o arquivo, o `container.xml` aponta para o arquivo OPF, e o OPF lista os capítulos (*spine*) e o sumário.
- **Renderização:** cada capítulo é inserido em um **Shadow DOM**, para que o CSS do livro não afete a interface (e vice-versa). Imagens e fontes do zip viram *blob URLs*.
- **Paginação:** no modo páginas, o capítulo é dividido em **colunas CSS**, e a virada de página é um deslocamento horizontal. A largura é limitada a cerca de 65 caracteres por linha, e telas largas mostram duas colunas.
- **Persistência:** preferências e progresso (capítulo e posição dentro dele) ficam no `localStorage` do navegador, com chave prefixada por `epub-reader:`.

## Limitações

- Livros com **DRM** não abrem.
- O arquivo do livro **não é guardado** pelo navegador, apenas o progresso. Para continuar um livro da lista "Continuar lendo", selecione o arquivo de novo e a leitura volta ao ponto salvo.
- O progresso é salvo por navegador. Limpar os dados do site apaga a biblioteca e as preferências.
- EPUBs de layout fixo (como alguns quadrinhos) podem não ficar bem formatados.
- Links externos dentro dos livros não são abertos.

## Tecnologias

HTML, CSS e JavaScript puros, mais o [JSZip](https://stuk.github.io/jszip/) para ler o arquivo zip.

## Licença

Defina a licença do projeto aqui (por exemplo, MIT).
