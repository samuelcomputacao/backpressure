import { engine, bus } from "../engine/singleton.js";

engine.iniciar();

const ok = (data) => Promise.resolve({ data });

const axios = {
  get(url) {
    if (url.endsWith("/status")) return ok(engine.montaStatus());
    return Promise.reject(new Error(`GET não suportado: ${url}`));
  },
  post(url, corpo) {
    if (url.endsWith("/pause")) {
      engine.pause();
      return ok(engine.montaStatus());
    }
    if (url.endsWith("/start")) {
      engine.start();
      return ok(engine.montaStatus());
    }
    if (url.endsWith("/reset")) {
      engine.reset();
      return ok(engine.montaStatus());
    }
    if (url.endsWith("/velocidade")) {
      engine.setVelocidade(corpo?.velocidade);
      return ok(engine.montaStatus());
    }
    if (url.endsWith("/simulacao")) {
      engine.enfileiraProcessos(corpo ?? []);
      return ok(null);
    }
    if (url.endsWith("/adicionar")) {
      engine.enfileiraProcesso(corpo);
      return ok(null);
    }
    if (url.endsWith("/configuracao")) {
      engine.alteraConfiguracao(corpo);
      return ok(null);
    }
    return Promise.reject(new Error(`POST não suportado: ${url}`));
  },
};

class SockJS {
  close() {}
}

class Client {
  constructor(opcoes = {}) {
    this.opcoes = opcoes;
    this.assinaturas = [];
  }

  activate() {
    this.opcoes?.onConnect?.();
  }

  deactivate() {
    this.assinaturas.forEach((assinatura) => assinatura.cancelar());
    this.assinaturas = [];
  }

  subscribe(topico, callback) {
    const assinatura = bus.assinar(topico, callback);
    this.assinaturas.push(assinatura);
    return assinatura;
  }
}

export { axios, SockJS, Client };
