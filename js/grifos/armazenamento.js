// Persistência em localStorage. Para trocar por uma API, basta reescrever este arquivo.
const Armazenamento = (function () {
  const PREFIXO = 'leitor:grifos:v1:';

  function listar(docId) {
    try {
      return JSON.parse(localStorage.getItem(PREFIXO + docId)) || [];
    } catch (erro) {
      console.error('Não foi possível ler os grifos', erro);
      return [];
    }
  }

  // Retorna false se não gravou (cota cheia, modo privado etc.)
  function salvar(docId, grifos) {
    try {
      localStorage.setItem(PREFIXO + docId, JSON.stringify(grifos));
      return true;
    } catch (erro) {
      console.error('Não foi possível salvar os grifos', erro);
      return false;
    }
  }

  return { listar: listar, salvar: salvar };
})();
