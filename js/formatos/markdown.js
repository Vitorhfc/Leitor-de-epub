async function abrirMarkdown(arquivo, leitor) {
  const texto = await arquivo.text();
  leitor.innerHTML = marked.parse(texto);
  Grifos.abrir(leitor, 'md:' + arquivo.name);
}
