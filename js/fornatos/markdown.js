async function abrirMarkdown(arquivo, leitor) {
  const texto = await arquivo.text();
  // DOMParser não executa nada: o HTML é limpo antes de entrar na página
  const doc = new DOMParser().parseFromString(marked.parse(texto), 'text/html');
  limparHtml(doc);
  leitor.innerHTML = doc.body.innerHTML;
  Grifos.abrir(leitor, 'md:' + arquivo.name);
}

// Remove o que executaria código vindo de um documento externo
function limparHtml(doc) {
  doc.querySelectorAll('script, iframe, frame, object, embed, base, meta, form, animate, set').forEach(function (e) { e.remove(); });
  doc.querySelectorAll('*').forEach(function (e) {
    Array.from(e.attributes).forEach(function (a) {
      if (/^on/i.test(a.name) || /^(javascript|vbscript):/i.test(a.value.replace(/[\x00-\x20]/g, ''))) e.removeAttribute(a.name);
    });
  });
}
