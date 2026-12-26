// Ancoragem por texto: funções puras, sem DOM.
// Tudo é comparado SEM espaços, então quebra de linha, reformatação e <br> do PDF não atrapalham.
const Ancora = (function () {
  const CONTEXTO = 32;   // caracteres guardados antes/depois
  const MINIMO = 16;     // contexto que precisa bater para aceitar
  const MARGEM = 8;      // vantagem sobre o 2º candidato
  const LONGO = 40;      // trecho longo e único dispensa contexto

  function limpar(texto) { return texto.replace(/\s+/g, ''); }

  function criar(texto, inicio, fim, tamanho) {
    const n = tamanho || CONTEXTO;
    return {
      chave: texto.slice(inicio, fim),
      antes: texto.slice(Math.max(0, inicio - n), inicio),
      depois: texto.slice(fim, fim + n)
    };
  }

  function iguaisNoFim(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++;
    return n;
  }

  function iguaisNoInicio(a, b) {
    let n = 0;
    while (n < a.length && n < b.length && a[n] === b[n]) n++;
    return n;
  }

  // Retorna { inicio, fim } ou null. Na dúvida, null: melhor pendente que errado.
  function localizar(texto, a, exigirContexto) {
    if (!a.chave) return null;
    const achados = [];
    for (let i = texto.indexOf(a.chave); i !== -1; i = texto.indexOf(a.chave, i + 1)) {
      const fim = i + a.chave.length;
      const pontos =
        iguaisNoFim(texto.slice(Math.max(0, i - a.antes.length), i), a.antes) +
        iguaisNoInicio(texto.slice(fim, fim + a.depois.length), a.depois);
      achados.push({ inicio: i, fim: fim, pontos: pontos });
    }
    if (!achados.length) return null;
    achados.sort(function (x, y) { return y.pontos - x.pontos; });

    const melhor = achados[0];
    const total = a.antes.length + a.depois.length;
    const longoEUnico = !exigirContexto && achados.length === 1 && a.chave.length >= LONGO;
    if (!longoEUnico && melhor.pontos < Math.min(MINIMO, total)) return null;
    if (achados[1] && melhor.pontos - achados[1].pontos < MARGEM) return null;
    return { inicio: melhor.inicio, fim: melhor.fim };
  }

  // Aumenta o contexto até a âncora apontar exatamente para o trecho selecionado.
  function criarUnica(texto, inicio, fim) {
    for (const n of [CONTEXTO, 128, 512]) {
      const a = criar(texto, inicio, fim, n);
      const r = localizar(texto, a);
      if (r && r.inicio === inicio) return a;
    }
    return null;
  }

  return { limpar: limpar, criarUnica: criarUnica, localizar: localizar };
})();
