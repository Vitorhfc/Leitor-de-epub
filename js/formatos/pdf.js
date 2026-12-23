async function abrirPdf(arquivo, leitor) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const dados = await arquivo.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: dados, isEvalSupported: false }).promise;

  leitor.innerHTML = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const pagina = await pdf.getPage(i);
    const viewport = pagina.getViewport({ scale: 1.5 });

    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    canvas.className = 'pagina-pdf';
    const folha = document.createElement('div');
    folha.className = 'folha-pdf';
    const camada = document.createElement('div');
    camada.className = 'textLayer';
    folha.append(canvas, camada);
    leitor.appendChild(folha);

    await pagina.render({
      canvasContext: canvas.getContext('2d'),
      viewport: viewport
    }).promise;

    // texto selecionável por cima da imagem da página
    camada.style.setProperty('--scale-factor', viewport.scale);
    await pdfjsLib.renderTextLayer({
      textContentSource: await pagina.getTextContent(),
      container: camada,
      viewport: viewport
    }).promise;

    compensarFonteMinima(camada);

    const fimSelecao = document.createElement('div'); // ver "Seleção", no fim do arquivo
    fimSelecao.className = 'fim-selecao';
    camada.appendChild(fimSelecao);

    // a camada acompanha o tamanho exibido do canvas (celular, rotação, janela)
    new ResizeObserver(function () {
      if (canvas.clientWidth) {
        camada.style.setProperty('--scale-factor', viewport.scale * canvas.clientWidth / canvas.width);
      }
    }).observe(canvas);
  }

  Grifos.abrir(leitor, 'pdf:' + arquivo.name);
}

// Alguns navegadores impõem um tamanho mínimo de fonte. Em telas estreitas isso
// aumentaria o texto invisível (e os grifos) além da página. Aqui a fonte é
// ampliada acima do mínimo e reduzida de volta por transform, sem mudar o texto.
function compensarFonteMinima(camada) {
  const sonda = document.createElement('div');
  sonda.style.cssText = 'position:absolute;visibility:hidden;font-size:1px;line-height:1';
  sonda.textContent = 'a';
  document.body.appendChild(sonda);
  const minimo = sonda.getBoundingClientRect().height;
  sonda.remove();
  if (minimo <= 1.5) return; // sem mínimo: a camada do pdf.js fica como está

  camada.querySelectorAll('span').forEach(function (span) {
    if (!span.style.fontSize) return;
    span.style.fontSize = 'calc(' + span.style.fontSize + ' * ' + minimo + ')';
    span.style.transform += ' scale(' + 1 / minimo + ')';
  });
}

//#region Seleção
// Os trechos da camada de texto são soltos na página. Sem ajuda, arrastar por uma
// margem ou espaço vazio faz a seleção saltar e pegar muito mais do que o desejado.
// Um elemento invisível acompanha a ponta da seleção e cobre os vazios
// (mesma técnica do visualizador oficial do PDF.js).
(function () {
  let anterior = null;

  function soltar(camada) {
    camada.classList.remove('selecionando');
    camada.appendChild(camada.querySelector(':scope > .fim-selecao'));
  }

  function soltarTodas() {
    document.querySelectorAll('.textLayer.selecionando').forEach(soltar);
  }

  document.addEventListener('pointerup', soltarTodas);

  document.addEventListener('selectionchange', function () {
    const selecao = window.getSelection();
    if (!selecao.rangeCount) return soltarTodas();
    const faixa = selecao.getRangeAt(0);

    document.querySelectorAll('.textLayer').forEach(function (camada) {
      if (faixa.intersectsNode(camada)) camada.classList.add('selecionando');
      else if (camada.classList.contains('selecionando')) soltar(camada);
    });

    if (CSS.supports('-moz-user-select', 'none')) return; // o Firefox não precisa mover

    // qual ponta está sendo arrastada: a do início ou a do fim?
    const noInicio = anterior &&
      (faixa.compareBoundaryPoints(Range.END_TO_END, anterior) === 0 ||
       faixa.compareBoundaryPoints(Range.START_TO_END, anterior) === 0);
    anterior = faixa.cloneRange();

    let no = noInicio ? faixa.startContainer : faixa.endContainer;
    if (!noInicio && faixa.endOffset === 0) { // termina antes do nó: a ponta real é o anterior
      while (no && !no.previousSibling) no = no.parentNode;
      no = no && no.previousSibling;
    }
    const elemento = no && (no.nodeType === Node.ELEMENT_NODE ? no : no.parentElement);
    const camada = elemento && elemento.closest('.textLayer');
    if (!camada || camada === no) return;
    while (no.parentNode !== camada) no = no.parentNode; // sobe de dentro de um grifo até o trecho
    camada.insertBefore(camada.querySelector(':scope > .fim-selecao'), noInicio ? no : no.nextSibling);
  });
})();
//#endregion
