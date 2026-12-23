// Backup portátil (.leitor): o arquivo original + os dados de estudo, num ZIP.
const Backup = (function () {
  const VERSAO = 1; // versões antigas entrarão como conversores para a atual
  const TIPOS = ['grifos', 'sublinhados', 'notas', 'caderno'];
  const NOMES = { grifos: 'Grifos', sublinhados: 'Sublinhados', notas: 'Notas vinculadas', caderno: 'Notas do caderno' };
  const MB = 1024 * 1024, MAX_PACOTE = 300 * MB, MAX_JSON = 10 * MB;
  const entrada = document.getElementById('arquivo-backup');
  const janela = document.createElement('dialog');
  janela.className = 'editor-nota backup';
  document.body.appendChild(janela);
  let ocupado = false;
  janela.addEventListener('cancel', function (e) { if (ocupado) e.preventDefault(); });
  janela.addEventListener('close', function () { if (!ocupado) inputArquivo.disabled = false; });

  // Uma só janela para todos os estados. Sem botões = operação em andamento.
  function mostrar(titulo, linhas, botoes) {
    ocupado = !botoes;
    janela.textContent = '';
    const h = document.createElement('h2');
    h.textContent = titulo;
    janela.appendChild(h);
    (linhas || []).forEach(function (texto) {
      const p = document.createElement('p');
      p.textContent = texto;
      janela.appendChild(p);
    });
    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    (botoes || []).forEach(function (par) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = par[0];
      b.onclick = par[1];
      acoes.appendChild(b);
    });
    janela.appendChild(acoes);
    janela.setAttribute('aria-busy', String(ocupado));
    if (!janela.open) janela.showModal();
    inputArquivo.disabled = true; // impede soltar outro arquivo durante a operação
  }
  function encerrar() { ocupado = false; janela.close(); inputArquivo.disabled = false; }
  function falha(titulo, erro) {
    console.error(erro);
    mostrar(titulo, [erro.message], [['Fechar', encerrar]]);
  }
  function exigir(condicao, mensagem) { if (!condicao) throw new Error(mensagem); }

  function chave(docId, tipo) { return 'leitor:' + tipo + ':v1:' + docId; }
  function formatoDe(nome) {
    return FORMATOS.find(function (f) {
      return f.extensoes.some(function (e) { return nome.toLowerCase().endsWith(e); });
    });
  }

  function registrosValidos(itens, tipo) {
    const campos = ['id', 'criadoEm'].concat(
      tipo === 'caderno' ? ['nota', 'modificadoEm'] : ['texto', 'chave', 'antes', 'depois', 'secao'],
      tipo === 'notas' ? ['nota', 'modificadoEm'] : []);
    const ids = new Set();
    return Array.isArray(itens) && itens.every(function (g) {
      if (!g || !campos.every(function (c) { return typeof g[c] === 'string'; })) return false;
      if (!/^[\w-]+$/.test(g.id) || ids.has(g.id)) return false;
      ids.add(g.id);
      return (g.cor === undefined || typeof g.cor === 'string') && (g.local === undefined || typeof g.local === 'string');
    });
  }

  function resumo(dados) { return TIPOS.map(function (t) { return NOMES[t] + ': ' + dados[t].length; }); }

  //#region Exportação
  function lerDados(docId) {
    const dados = {};
    TIPOS.forEach(function (tipo) {
      const itens = Armazenamento.listar(docId, tipo);
      exigir(itens && registrosValidos(itens, tipo),
        'Não foi possível recuperar os dados de "' + NOMES[tipo] + '". Nenhum backup foi gerado.');
      dados[tipo] = itens;
    });
    dados.arquivo = localStorage.getItem(chave(docId, 'arquivo'));
    return dados;
  }

  function exportar() {
    const docId = Grifos.docId(), arquivo = arquivoAberto;
    if (!docId || !arquivo) return;
    try {
      exigir(!Grifos.temRascunho(docId), 'Há texto do caderno que não foi salvo. Salve-o antes de exportar.');
      const dados = lerDados(docId);
      mostrar('Exportar livro', ['O arquivo .leitor levará o livro original e:'].concat(resumo(dados)), [
        ['Cancelar', encerrar],
        ['Exportar', function () { gerar(docId, arquivo); }]
      ]);
    } catch (erro) { falha('Não foi possível exportar', erro); }
  }

  async function gerar(docId, arquivo) {
    mostrar('Exportando…', ['Montando o backup.']);
    try {
      const dados = lerDados(docId);
      const caminho = 'livro/documento' + arquivo.name.slice(arquivo.name.lastIndexOf('.')).toLowerCase();
      const manifesto = {
        formato: 'leitor-backup', versao: VERSAO, criadoEm: new Date().toISOString(),
        documento: { nome: arquivo.name, formato: formatoDe(arquivo.name).chave, docId: docId },
        arquivos: { documento: caminho }
      };
      const zip = new JSZip(), opcoes = { createFolders: false };
      TIPOS.concat('arquivo').forEach(function (tipo) {
        const nome = 'dados/' + tipo + '.json', texto = JSON.stringify(dados[tipo]);
        exigir(new Blob([texto]).size <= MAX_JSON, 'Os dados de estudo excedem o limite do backup.');
        manifesto.arquivos[tipo] = nome;
        zip.file(nome, texto, opcoes);
      });
      zip.file(caminho, await arquivo.arrayBuffer(), opcoes);
      zip.file('manifest.json', JSON.stringify(manifesto, null, 2), opcoes);
      const pacote = await zip.generateAsync({ type: 'blob' });
      exigir(pacote.size <= MAX_PACOTE, 'O livro é grande demais para um backup (limite de 300 MB).');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(pacote);
      link.download = arquivo.name.replace(/\.[^.]+$/, '') + '.leitor';
      link.click();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 60000);
      mostrar('Backup gerado', ['O download de "' + link.download + '" foi iniciado.'], [['Fechar', encerrar]]);
    } catch (erro) { falha('Não foi possível exportar', erro); }
  }
  //#endregion

  //#region Leitura e validação
  // O JSZip esconde nomes repetidos; por isso o índice do ZIP é conferido antes.
  function conferirIndice(buffer, permitidos) {
    const v = new DataView(buffer);
    let fim = buffer.byteLength - 22;
    while (fim >= 0 && v.getUint32(fim, true) !== 0x06054b50) fim--;
    exigir(fim >= 0, 'O arquivo não é um backup válido.');
    const total = v.getUint16(fim + 10, true);
    let p = v.getUint32(fim + 16, true);
    const vistos = new Set();
    for (let i = 0; i < total; i++) {
      exigir(p + 46 <= buffer.byteLength && v.getUint32(p, true) === 0x02014b50, 'O pacote está corrompido.');
      const tamanho = v.getUint32(p + 24, true), n = v.getUint16(p + 28, true);
      const nome = new TextDecoder().decode(new Uint8Array(buffer, p + 46, n));
      exigir(permitidos.test(nome) && !vistos.has(nome), 'O pacote contém arquivos inesperados ou repetidos.');
      exigir(tamanho <= (nome.startsWith('livro/') ? MAX_PACOTE : MAX_JSON), 'O pacote tem um arquivo grande demais.');
      vistos.add(nome);
      p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
  }

  // Recalcula a identidade a partir do próprio documento (mesma regra dos leitores)
  async function identidade(arquivo, formato) {
    if (formato === 'pdf') {
      exigir((await arquivo.slice(0, 1024).text()).includes('%PDF-'), 'O documento não é um PDF válido.');
      return 'pdf:' + arquivo.name;
    }
    if (formato === 'markdown') return 'md:' + arquivo.name;
    const zip = await JSZip.loadAsync(arquivo);
    const container = zip.file('META-INF/container.xml');
    exigir(container, 'O documento não é um EPUB válido.');
    const raiz = lerXml(await container.async('text')).querySelector('rootfile');
    const opf = raiz && zip.file(raiz.getAttribute('full-path'));
    exigir(opf, 'O documento não é um EPUB válido.');
    const id = lerXml(await opf.async('text')).getElementsByTagNameNS('*', 'identifier')[0];
    return 'epub:' + ((id && id.textContent.trim()) || arquivo.name);
  }

  async function ler(pacote) {
    exigir(pacote.size <= MAX_PACOTE, 'O backup é grande demais (limite de 300 MB).');
    const buffer = await pacote.arrayBuffer();
    conferirIndice(buffer, /^(manifest\.json|livro\/documento\.(epub|pdf|md|markdown)|dados\/(grifos|sublinhados|notas|caderno|arquivo)\.json)$/);
    const zip = await JSZip.loadAsync(buffer, { checkCRC32: true });
    async function json(nome) {
      const item = zip.file(nome);
      exigir(item, 'Falta "' + nome + '" no pacote.');
      try { return JSON.parse(await item.async('string')); } catch (e) { throw new Error('"' + nome + '" está malformado.'); }
    }
    const m = await json('manifest.json');
    exigir(m && m.formato === 'leitor-backup', 'O manifesto não é de um backup do Leitor.');
    exigir(m.versao === VERSAO, 'Versão de backup não suportada: ' + m.versao + '.');
    const d = m.documento || {}, caminho = (m.arquivos || {}).documento;
    exigir(typeof d.nome === 'string' && !/[\/\\]/.test(d.nome) && typeof caminho === 'string', 'O manifesto está incompleto.');
    const formato = formatoDe(d.nome);
    exigir(formato && formato.chave === d.formato, 'Formato de documento inválido.');
    exigir(caminho === 'livro/documento' + d.nome.slice(d.nome.lastIndexOf('.')).toLowerCase() && zip.file(caminho),
      'O documento original não está no pacote.');
    const dados = {};
    for (const tipo of TIPOS) {
      dados[tipo] = await json('dados/' + tipo + '.json');
      exigir(registrosValidos(dados[tipo], tipo), 'Há registros inválidos em "' + NOMES[tipo] + '".');
    }
    dados.arquivo = await json('dados/arquivo.json');
    exigir(dados.arquivo === null || /^[0-9a-f]{64}$/.test(dados.arquivo), 'A impressão digital é inválida.');
    const arquivo = new File([await zip.file(caminho).async('arraybuffer')], d.nome);
    exigir(await identidade(arquivo, d.formato) === d.docId, 'A identidade do documento não confere com o manifesto.');
    return { docId: d.docId, nome: d.nome, rotulo: formato.rotulo, criadoEm: m.criadoEm, dados: dados, arquivo: arquivo };
  }
  //#endregion

  //#region Restauração
  function fotografar(docId) {
    const foto = {};
    TIPOS.concat('arquivo').forEach(function (t) { foto[chave(docId, t)] = localStorage.getItem(chave(docId, t)); });
    return foto;
  }

  // Une por identificador. Notas divergentes ficam as duas; marcações mantêm a cor local.
  function mesclar(tipo, atuais, novos) {
    const marca = tipo === 'grifos' || tipo === 'sublinhados';
    const lugar = function (g) { return JSON.stringify([g.secao, g.chave, g.antes, g.depois]); };
    const lista = atuais.slice();
    novos.forEach(function (n) {
      const mesmo = lista.find(function (a) { return a.id === n.id; });
      if (marca) {
        if (mesmo) exigir(mesmo.texto === n.texto, 'Dois registros diferentes de "' + NOMES[tipo] + '" têm o mesmo identificador. Não é seguro mesclar.');
        else if (!lista.some(function (a) { return lugar(a) === lugar(n); })) lista.push(n);
        return;
      }
      const igual = function (a) { return a.nota === n.nota && a.texto === n.texto && a.criadoEm === n.criadoEm; };
      if (lista.some(igual)) return;
      let id = n.id;
      for (let i = 1; lista.some(function (a) { return a.id === id; }); i++) id = n.id + '-b' + i;
      lista.push(Object.assign({}, n, { id: id }));
    });
    return lista;
  }

  // Prepara todos os valores antes de tocar no armazenamento
  function preparar(b, modo) {
    const novos = {};
    TIPOS.forEach(function (tipo) {
      let itens = b.dados[tipo];
      if (modo === 'mesclar') {
        const atuais = Armazenamento.listar(b.docId, tipo);
        exigir(atuais && registrosValidos(atuais, tipo), 'Os dados atuais de "' + NOMES[tipo] + '" estão ilegíveis. Não é possível mesclar.');
        itens = mesclar(tipo, atuais, itens);
      }
      novos[chave(b.docId, tipo)] = JSON.stringify(itens);
    });
    const local = localStorage.getItem(chave(b.docId, 'arquivo'));
    if (modo === 'mesclar' && !b.docId.startsWith('epub:')) {
      exigir(!local || !b.dados.arquivo || local === b.dados.arquivo,
        'O documento deste navegador tem o mesmo nome, mas conteúdo diferente. Não é seguro mesclar.');
    }
    novos[chave(b.docId, 'arquivo')] = b.dados.arquivo;
    return novos;
  }

  // Remove tudo antes de escrever: libera cota, inclusive na hora de desfazer
  function gravar(valores) {
    Object.keys(valores).forEach(function (k) { localStorage.removeItem(k); });
    Object.keys(valores).forEach(function (k) {
      if (valores[k] === null) return;
      localStorage.setItem(k, valores[k]);
      exigir(localStorage.getItem(k) === valores[k], 'A gravação não foi confirmada.');
    });
  }

  function desfazer(foto) {
    try { gravar(foto); return 'Os dados anteriores foram mantidos.'; }
    catch (e) {
      console.error('Cópia dos dados anteriores', foto, e);
      return 'Também não foi possível recolocar os dados anteriores. Não feche esta aba: há uma cópia no console do navegador.';
    }
  }

  async function restaurar(b, modo) {
    mostrar('Importando…', ['Restaurando o livro.']);
    let foto = null;
    try {
      exigir(!Grifos.temRascunho(b.docId), 'Há texto do caderno que não foi salvo neste livro.');
      if (modo !== 'manter') {
        const novos = preparar(b, modo);
        foto = fotografar(b.docId);
        try { gravar(novos); }
        catch (e) { throw new Error('O armazenamento recusou a gravação (pode estar cheio). ' + desfazer(foto)); }
      }
      janela.close(); // o leitor pode precisar mostrar avisos
      if (!await abrirArquivo(b.arquivo)) {
        throw new Error('O documento do backup não pôde ser aberto. ' + (foto ? desfazer(foto) : ''));
      }
      mostrar(modo === 'manter' ? 'Livro aberto' : 'Backup importado',
        [modo === 'manter' ? 'Os dados deste navegador não foram alterados.' : 'O livro e os dados de estudo foram restaurados.'],
        [['Continuar lendo', encerrar]]);
    } catch (erro) { falha('A importação não foi concluída', erro); }
  }

  async function importar(pacote) {
    mostrar('Analisando o backup…', [pacote.name]);
    try {
      const b = await ler(pacote);
      const linhas = [b.nome + ' (' + b.rotulo + ')', 'Exportado em ' + new Date(b.criadoEm).toLocaleString('pt-BR')].concat(resumo(b.dados));
      const conflito = TIPOS.some(function (t) { const v = localStorage.getItem(chave(b.docId, t)); return v !== null && v !== '[]'; });
      const botoes = [['Cancelar', encerrar]];
      const acao = function (rotulo, modo) {
        const foto = JSON.stringify(fotografar(b.docId));
        botoes.push([rotulo, function () {
          // outra aba pode ter mudado os dados enquanto a decisão estava aberta
          if (JSON.stringify(fotografar(b.docId)) !== foto) return importar(pacote);
          restaurar(b, modo);
        }]);
      };
      if (conflito) {
        linhas.push('Este navegador já tem dados deste livro. Substituir troca os dados atuais pelos do backup. Mesclar mantém os dois; em um mesmo grifo ou sublinhado, vale a cor atual, e notas divergentes são guardadas em duplicidade.');
        acao('Só abrir o livro', 'manter');
        acao('Substituir', 'substituir');
        acao('Mesclar', 'mesclar');
      } else acao('Importar', 'substituir');
      mostrar('Backup válido', linhas, botoes);
    } catch (erro) { falha('Não foi possível importar este backup', erro); }
  }
  //#endregion

  document.querySelector('[data-exportar]').addEventListener('click', exportar);
  document.querySelector('[data-importar]').addEventListener('click', function () { entrada.click(); });
  entrada.addEventListener('change', function () {
    const pacote = entrada.files[0];
    entrada.value = '';
    if (pacote) importar(pacote);
  });
  return { importar: importar };
})();
