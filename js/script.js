const inputArquivo = document.getElementById('arquivo');
const leitor = document.getElementById('leitor');

inputArquivo.addEventListener('change', async function () {
  const arquivo = inputArquivo.files[0];
  if (!arquivo) return;

  const nome = arquivo.name.toLowerCase();
  Grifos.fechar();
  leitor.textContent = 'Carregando...';
  inputArquivo.disabled = true; // evita misturar dois arquivos durante o carregamento

  try {
    if (nome.endsWith('.epub')) {
      await abrirEpub(arquivo, leitor);
    } else if (nome.endsWith('.pdf')) {
      await abrirPdf(arquivo, leitor);
    } else if (nome.endsWith('.md') || nome.endsWith('.markdown')) {
      await abrirMarkdown(arquivo, leitor);
    } else {
      leitor.textContent = 'Formato não suportado.';
    }
  } catch (erro) {
    console.error(erro);
    leitor.textContent = 'Erro ao abrir o arquivo: ' + erro.message;
  } finally {
    inputArquivo.disabled = false;
  }
});
