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
    leitor.appendChild(canvas);

    await pagina.render({
      canvasContext: canvas.getContext('2d'),
      viewport: viewport
    }).promise;
  }
}
