// Um EPUB é um .zip com capítulos em HTML dentro.
async function abrirEpub(arquivo, leitor) {
  const zip = await JSZip.loadAsync(arquivo);

  // 1) container.xml diz onde está o arquivo .opf
  const container = lerXml(await zip.file('META-INF/container.xml').async('text'));
  const caminhoOpf = container.querySelector('rootfile').getAttribute('full-path');
  const pastaOpf = caminhoOpf.includes('/')
    ? caminhoOpf.substring(0, caminhoOpf.lastIndexOf('/') + 1)
    : '';

  // 2) .opf lista os arquivos (manifest) e a ordem de leitura (spine)
  const opf = lerXml(await zip.file(caminhoOpf).async('text'));

  const arquivos = {};
  opf.querySelectorAll('manifest > item').forEach(function (item) {
    arquivos[item.getAttribute('id')] = item.getAttribute('href');
  });

  const capitulos = [];
  opf.querySelectorAll('spine > itemref').forEach(function (ref) {
    const href = arquivos[ref.getAttribute('idref')];
    if (href) capitulos.push(pastaOpf + decodeURIComponent(href));
  });

  if (capitulos.length === 0) throw new Error('EPUB sem capítulos');

  // identifica o livro pelo identificador interno (sobrevive a renomear o arquivo)
  const identificador = opf.getElementsByTagNameNS('*', 'identifier')[0];
  const docId = 'epub:' + ((identificador && identificador.textContent.trim()) || arquivo.name);

  // 3) monta a tela: barra de navegação + área do texto
  leitor.innerHTML =
    '<nav class="nav-epub" aria-label="Capítulos">' +
    '<button type="button" id="anterior"><span>Anterior</span></button>' +
    '<span id="posicao" aria-live="polite"></span>' +
    '<button type="button" id="proximo"><span>Próximo</span></button>' +
    '</nav>' +
    '<div id="capitulo"></div>';

  const areaCapitulo = document.getElementById('capitulo');
  const posicao = document.getElementById('posicao');
  const btnAnterior = document.getElementById('anterior');
  const btnProximo = document.getElementById('proximo');
  let atual = 0;

  async function mostrar(indice) {
    atual = indice;
    const caminho = capitulos[indice];
    const html = await zip.file(caminho).async('text');
    const doc = new DOMParser().parseFromString(html, 'text/html');

    doc.querySelectorAll('style, link').forEach(function (e) { e.remove(); });
    limparHtml(doc);

    // imagens vêm de dentro do zip: troca o caminho por um link temporário
    const imagens = doc.querySelectorAll('img, image');
    for (const img of imagens) {
      const atributo = img.hasAttribute('src') ? 'src' : 'xlink:href';
      const origem = img.getAttribute(atributo);
      if (!origem || origem.startsWith('data:')) continue;

      const caminhoImg = resolverCaminho(caminho, origem);
      const arqImg = zip.file(caminhoImg);
      if (arqImg) {
        const blob = await arqImg.async('blob');
        img.setAttribute(atributo, URL.createObjectURL(blob));
      }
    }

    areaCapitulo.innerHTML = doc.body ? doc.body.innerHTML : '';
    posicao.textContent = 'Capítulo ' + (indice + 1) + ' de ' + capitulos.length;
    btnAnterior.disabled = indice === 0;
    btnProximo.disabled = indice === capitulos.length - 1;
    window.scrollTo(0, 0);
    Interface.capitulo(indice, capitulos.length);
    Grifos.abrir(areaCapitulo, docId, caminho, capitulos, function (secao) { return mostrar(capitulos.indexOf(secao)); });
  }

  btnAnterior.onclick = function () { mostrar(atual - 1); };
  btnProximo.onclick = function () { mostrar(atual + 1); };

  await mostrar(0);
}

function lerXml(texto) {
  return new DOMParser().parseFromString(texto, 'application/xml');
}

// "OEBPS/texto/cap1.xhtml" + "../img/a.jpg" => "OEBPS/img/a.jpg"
function resolverCaminho(arquivoAtual, relativo) {
  const url = new URL(relativo, 'http://x/' + arquivoAtual);
  return decodeURIComponent(url.pathname.slice(1));
}
