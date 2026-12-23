const inputArquivo = document.getElementById('arquivo');
const leitor = document.getElementById('leitor');

const FORMATOS = [
  { chave: 'epub', rotulo: 'EPUB', extensoes: ['.epub'], abrir: abrirEpub },
  { chave: 'pdf', rotulo: 'PDF', extensoes: ['.pdf'], abrir: abrirPdf },
  { chave: 'markdown', rotulo: 'Markdown', extensoes: ['.md', '.markdown'], abrir: abrirMarkdown }
];

let arquivoAberto = null; // o File original, para a exportação

inputArquivo.addEventListener('change', function () {
  if (!inputArquivo.files.length) return;
  const arquivos = Array.from(inputArquivo.files);
  inputArquivo.value = ''; // permite escolher o mesmo arquivo de novo
  Mesa.abrir(arquivos);
});

// Retorna true se o documento abriu
async function abrirArquivo(arquivo) {
  arquivoAberto = null;

  const nome = arquivo.name.toLowerCase();
  const formato = FORMATOS.find(function (f) {
    return f.extensoes.some(function (extensao) { return nome.endsWith(extensao); });
  });

  if (!formato) {
    Interface.erro('Formato não suportado. Escolha um arquivo EPUB, PDF, Markdown ou um backup .leitor.');
    return;
  }

  Grifos.fechar();
  leitor.textContent = '';
  Interface.carregando(arquivo.name, formato);
  inputArquivo.disabled = true; // evita misturar dois arquivos durante o carregamento

  try {
    await formato.abrir(arquivo, leitor);
    // PDF e Markdown são identificados pelo nome: avisa se o conteúdo mudou
    if (formato.chave !== 'epub' && window.crypto && crypto.subtle) {
      const resumo = await crypto.subtle.digest('SHA-256', await arquivo.arrayBuffer());
      Grifos.conferir(Array.from(new Uint8Array(resumo), function (b) { return b.toString(16).padStart(2, '0'); }).join(''));
    }
    inputArquivo.disabled = false;
    Interface.pronto();
    arquivoAberto = arquivo;
    if (document.documentElement.hasAttribute('data-painel')) Mesa.aberto(arquivo.name);
    return true;
  } catch (erro) {
    console.error(erro);
    inputArquivo.disabled = false;
    Interface.erro('Não foi possível abrir o arquivo: ' + erro.message);
    return false;
  }
}
