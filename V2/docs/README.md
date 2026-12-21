# Marginália — leitor de EPUB

## 1. Visão geral
Leitor de EPUB que roda inteiro no navegador (HTML + CSS + JS puros, sem build e sem backend).

- Abrir EPUB por arrastar e soltar ou seletor, com capa, título e autor
- Leitura paginada ou em rolagem contínua, índice, barra de progresso e retomada da posição
- Grifos em 5 cores, sublinhado, notas com data e etiquetas coloridas
- Painel de anotações com busca, filtros e salto até o trecho
- Fonte, família (serifada, sem serifa, legibilidade), espaçamento, margens e temas Claro, Sépia, Escuro e Preto OLED
- Exportar um novo `.epub` com as anotações gravadas, ou só as anotações em Markdown/JSON
- Ao reabrir o EPUB exportado, as anotações são reconhecidas

## 2. Como rodar
Módulos ES (`<script type="module">`) não funcionam via `file://`; é preciso um servidor local:

```bash
python -m http.server 8000   # ou: npx serve
```

Depois abra `http://localhost:8000`. JSZip 3.10.1 vem do cdnjs e epub.js 0.3.93 do jsDelivr (o cdnjs só hospeda o epub.js 0.2.x, incompatível com a API usada), então é preciso internet na primeira carga.

## 3. Estrutura
| Arquivo | Função |
|---|---|
| `index.html` | Estrutura semântica, links de CSS e scripts |
| `css/base.css` | Reset, tokens, tipografia, textura de papel |
| `css/themes.css` | Temas e `prefers-color-scheme` |
| `css/layout.css` | Grid geral e duas colunas no desktop |
| `css/components.css` | Botões, chips, inputs, toasts, skeleton |
| `css/library.css` | Tela inicial, drop, cartão do livro |
| `css/reader.css` | Barras, fita marcadora, progresso, índice |
| `css/annotations.css` | Grifos, menu flutuante, editor, lista |
| `css/sheets.css` | Bottom sheet (mobile) e painel lateral (desktop) |
| `css/animations.css` | Keyframes e `prefers-reduced-motion` |
| `js/main.js` | Entrada: biblioteca e ligação dos módulos |
| `js/state.js` | Estado global e eventos (pub/sub) |
| `js/storage.js` | `localStorage` com try/catch |
| `js/epub-loader.js` | Validação, metadados, capa, índice |
| `js/reader.js` | Renderização, progresso, configurações visuais |
| `js/selection.js` | Seleção de texto e menu flutuante |
| `js/highlights.js` | Criar, editar, remover e redesenhar grifos |
| `js/notes.js` | Editor de nota |
| `js/tags.js` | Etiquetas |
| `js/panel.js` | Índice e painel de anotações |
| `js/settings.js` | Controles de personalização |
| `js/exporter.js` | EPUB, Markdown e JSON |
| `js/importer.js` | Reconhece anotações de um EPUB exportado |
| `js/shortcuts.js` | Teclado e gestos |
| `js/ui.js` | Toasts e painéis |
| `js/utils.js` | Helpers e âncoras por texto |

## 4. Como o EPUB exportado guarda as anotações
- **Âncora**: cada grifo guarda `href` do capítulo e `start`/`end`, deslocamentos no texto do capítulo. Eles não mudam quando o HTML ganha marcações, o que torna a reimportação estável.
- **XHTML**: o trecho é envolvido em `<mark class="mg-hl mg-highlight|mg-underline mg-<cor>" data-id="…">`, com um `<style id="mg-css">` no `<head>`.
- **Capítulo "Minhas anotações"**: `mg-notas.xhtml`, declarado no `manifest` e no `spine` do OPF.
- **JSON**: `META-INF/anotacoes.json`, formato abaixo. Fica fora do manifest, e leitores ignoram arquivos desconhecidos em `META-INF`.

```json
{ "app": "marginalia", "version": 1,
  "book": { "id": "", "title": "", "author": "" },
  "tags": [{ "id": "", "name": "", "color": "#7a1f33" }],
  "highlights": [{ "id": "", "href": "cap1.xhtml", "start": 120, "end": 168,
    "text": "", "color": "yellow", "type": "highlight", "note": "", "tags": [], "created": 0 }] }
```

**Importer**: ao abrir um EPUB, se existir `META-INF/anotacoes.json` com `app: "marginalia"`, os grifos e etiquetas são mesclados por `id`. As `<mark>` do XHTML ficam transparentes no leitor, e o desenho vem das camadas SVG do epub.js. Reexportar remove as marcas antigas e grava as atuais, sem duplicar.

## 5. Atalhos e gestos
| Ação | Atalho |
|---|---|
| Próxima / anterior | `→` `←` (ou `PageDown`/`PageUp`) |
| Grifar seleção (amarelo) | `H` |
| Grifar e abrir nota | `N` |
| Buscar anotações | `Ctrl+F` |
| Fechar menu/painel | `Esc` |
| Virar página | deslizar para os lados (modo páginas) |
| Renomear etiqueta | duplo clique na etiqueta do painel |
| Trocar cor da etiqueta | botão direito / toque longo |

## 6. Decisões de design
- **Paleta**: papel quente, tinta marrom-escura e um único acento bordô (`#7a1f33`), também usado na fita marcadora. No escuro o acento clareia para manter o contraste.
- **Tipografia**: Literata (leitura, desenhada para telas) e Inter (interface); Atkinson Hyperlegible como opção de legibilidade.
- **Animações**: o menu e os diálogos entram com mola, o painel desliza, o grifo "pinta" da esquerda para a direita, a troca de tema transiciona. Tudo respeita `prefers-reduced-motion`.

## 7. Limitações e próximos passos
- Grifos que se sobrepõem são exportados aninhados e podem ficar visualmente mais escuros.
- O capítulo "Minhas anotações" não entra no índice (`nav`) do EPUB.
- O remover grifo fica no editor (toque no grifo), não no menu de seleção.
- Persistência em `localStorage` (indexada pelo identificador do livro); migrar para IndexedDB para livros muito anotados.
- Próximos passos: busca no texto do livro, exportar para PDF, sincronização entre dispositivos.
