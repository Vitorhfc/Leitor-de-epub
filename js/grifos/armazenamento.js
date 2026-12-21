// Persistência em localStorage. Para trocar por uma API, basta reescrever este arquivo.
const Armazenamento = (function () {
  function chave(docId, tipo) { return 'leitor:' + (tipo || 'grifos') + ':v1:' + docId; }

  // Retorna null se o registro existe mas está ilegível: quem chama não deve sobrescrevê-lo.
  function listar(docId, tipo) {
    try {
      const itens = JSON.parse(localStorage.getItem(chave(docId, tipo)) || '[]');
      return Array.isArray(itens) ? itens : null;
    } catch (erro) {
      console.error('Não foi possível ler as marcações', erro);
      return null;
    }
  }

  // Retorna false se não gravou (cota cheia, modo privado etc.)
  function salvar(docId, itens, tipo) {
    try {
      localStorage.setItem(chave(docId, tipo), JSON.stringify(itens));
      return true;
    } catch (erro) {
      console.error('Não foi possível salvar os grifos', erro);
      return false;
    }
  }

  return { listar: listar, salvar: salvar };
})();
