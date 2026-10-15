export const TOPICOS = {
  ADD: "/bp/add-prc",
  UPDATE: "/bp/update-prc",
  REMOVE: "/bp/remove-prc",
  DATA: "/bp/data-prc",
  STATUS: "/bp/status",
};

export const criarBus = () => {
  const assinantes = new Map();

  return {
    assinar(topico, callback) {
      if (!assinantes.has(topico)) {
        assinantes.set(topico, new Set());
      }
      assinantes.get(topico).add(callback);
      return {
        cancelar() {
          assinantes.get(topico)?.delete(callback);
        },
      };
    },

    publicar(topico, payload) {
      const mensagem = { body: JSON.stringify(payload) };
      assinantes.get(topico)?.forEach((callback) => callback(mensagem));
    },
  };
};
