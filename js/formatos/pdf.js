async function abrirPdf(arquivo, leitor) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  const dados = await arquivo.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: dados }).promise;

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

    // a camada acompanha o tamanho exibido do canvas (celular, rotação, janela)
    new ResizeObserver(function () {
      if (canvas.clientWidth) {
        camada.style.setProperty('--scale-factor', viewport.scale * canvas.clientWidth / canvas.width);
      }
    }).observe(canvas);
  }

  Grifos.abrir(leitor, 'pdf:' + arquivo.name);
}
