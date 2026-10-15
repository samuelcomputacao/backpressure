import { TOPICOS } from "./bus.js";

export const Status = {
  ENFILEIRADO: "ENFILEIRADO",
  EM_BUFFER: "EM_BUFFER",
  EXECUTANDO: "EXECUTANDO",
  FINALIZADO: "FINALIZADO",
  AGENDADO: "AGENDADO",
};

export const TEMPO_MAXIMO_FAKE = 15;
export const FILHOS_G = 30;
export const TIPO_FILHO_G = "G1";
export const TICK_ESCALONADOR_MS = 1000;
export const WAIT_BP_MS = 400;
export const WAIT_DISPATCH_MS = 400;
export const PASSO_PROCESSO_MS = 1000;
export const ESPERA_G_MS = 500;
export const INTERVALO_CONSUMO_MS = 1000;
export const JANELA_GRAFICO_MS = 2 * 60 * 1000;
export const TAMANHO_POOL_PADRAO = 10;

export const VELOCIDADES_PERMITIDAS = [0.5, 1, 2, 4];
export const VELOCIDADE_PADRAO = 1;
export const VELOCIDADE_RESET = 1;

class InterrompidaError extends Error {
  constructor() {
    super("Thread interrompida");
    this.name = "InterrompidaError";
  }
}

const serializarProcesso = (processo) => ({
  id: processo.id,
  tipo: processo.tipo,
  status: processo.status,
  tempo: processo.tempo,
  configuracao: {
    tamanho_pool: processo.configuracao.tamanho_pool,
    prioridades: { ...processo.configuracao.prioridades },
    limites: { ...processo.configuracao.limites },
    paused: processo.configuracao.paused,
  },
});

class ProcessoImpl {
  constructor({ id, tipo, configuracao }) {
    this.id = id;
    this.tipo = tipo;
    this.status = null;
    this.tempo = 0;
    this.configuracao = configuracao;
  }

  async run(feedback, thread) {
    while (this.tempo <= TEMPO_MAXIMO_FAKE) {
      try {
        await thread.dormir(PASSO_PROCESSO_MS);
      } catch {
        return;
      }
      if (thread.abortado) return;
      if (!this.configuracao.paused) {
        this.tempo += 1;
        feedback();
      }
    }
  }
}

class ProcessoG extends ProcessoImpl {
  constructor({ id, tipo, configuracao, engine }) {
    super({ id, tipo, configuracao });
    Object.defineProperty(this, "engine", { value: engine, enumerable: false });
  }

  async run(feedback, thread) {
    const engine = this.engine;
    try {
      await thread.dormir(ESPERA_G_MS);
    } catch {
      return;
    }
    if (thread.abortado) return;

    const processos = new Set();
    for (let i = 0; i < FILHOS_G; i++) {
      if (thread.abortado) return;
      const processo = engine.criaProcesso(TIPO_FILHO_G, ProcessoImpl);
      engine.executaProcesso(processo);
      processos.add(processo);
      engine.publicar(TOPICOS.ADD, processo);
    }

    const algumAtivo = () =>
      [...processos].some(
        (p) => p.status === Status.EXECUTANDO || p.status === Status.AGENDADO,
      );

    while (algumAtivo()) {
      if (thread.abortado) return;
      try {
        await thread.dormir(PASSO_PROCESSO_MS);
      } catch {
        return;
      }
      if (thread.abortado) return;
      if (!this.configuracao.paused) {
        this.tempo += 1;
        feedback();
      }
    }
  }
}

export const criarThread = () => {
  const thread = { abortado: false, timers: new Set(), rejeicoes: new Set() };

  thread.dormir = (ms) =>
    new Promise((resolve, reject) => {
      if (thread.abortado) {
        reject(new InterrompidaError());
        return;
      }
      const timer = setTimeout(() => {
        thread.timers.delete(timer);
        thread.rejeicoes.delete(reject);
        resolve();
      }, ms);
      thread.timers.add(timer);
      thread.rejeicoes.add(reject);
    });

  thread.interruptar = () => {
    if (thread.abortado) return;
    thread.abortado = true;
    thread.timers.forEach((timer) => clearTimeout(timer));
    thread.timers.clear();
    const rejeicoes = [...thread.rejeicoes];
    thread.rejeicoes.clear();
    rejeicoes.forEach((reject) => reject(new InterrompidaError()));
  };

  return thread;
};

export const lerVelocidadeDaUrl = (search = "") => {
  const parametro = new URLSearchParams(search).get("velocidade");
  const valor = Number.parseFloat(parametro ?? "");
  return VELOCIDADES_PERMITIDAS.includes(valor) ? valor : VELOCIDADE_PADRAO;
};

export const criarEngine = (bus, { velocidade = VELOCIDADE_PADRAO } = {}) => {
  const engine = {
    velocidade:
      Number.isFinite(velocidade) && velocidade > 0
        ? velocidade
        : VELOCIDADE_PADRAO,
    rodando: false,
    geracao: 0,
    sequencia: 1,
    indiceRoundRobin: 0,
    filas: new Map(),
    buffers: new Map(),
    buffered: new Map(),
    poolExecucao: new Set(),
    filaExecutor: [],
    consumo: [],
    tarefas: new Set(),
    configuracao: {
      tamanho_pool: TAMANHO_POOL_PADRAO,
      prioridades: {},
      limites: {},
      paused: false,
    },
  };

  const dormir = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms / engine.velocidade));

  const serializar = (processo) => serializarProcesso(processo);

  engine.publicar = (topico, payload) => {
    bus.publicar(topico, serializar(payload));
  };

  engine.dormir = dormir;

  engine.criaThread = criarThread;

  engine.criaProcesso = (tipo, Classe = ProcessoImpl) => {
    const processo = new Classe({
      id: engine.sequencia++,
      tipo,
      configuracao: engine.configuracao,
      engine,
    });
    processo.status = Status.ENFILEIRADO;
    processo.tempo = 0;
    return processo;
  };

  engine.obterFila = (tipo) => {
    if (!engine.filas.has(tipo)) engine.filas.set(tipo, []);
    return engine.filas.get(tipo);
  };

  engine.obterBuffer = (tipo) => {
    if (!engine.buffers.has(tipo)) engine.buffers.set(tipo, []);
    return engine.buffers.get(tipo);
  };

  engine.enfileiraProcesso = (processoDTO) => {
    const tipo = processoDTO.tipo;
    const Classe = tipo === "G" ? ProcessoG : ProcessoImpl;
    const processo = engine.criaProcesso(tipo, Classe);
    engine.obterFila(tipo).push(processo);
    engine.publicar(TOPICOS.ADD, processo);
    return processo;
  };

  engine.enfileiraProcessos = (processoDTOs) => {
    processoDTOs.forEach((dto) => engine.enfileiraProcesso(dto));
  };

  engine.alteraConfiguracao = (configuracaoDTO) => {
    engine.configuracao.tamanho_pool = configuracaoDTO.tamanho_pool;
    engine.configuracao.prioridades = configuracaoDTO.prioridades;
    engine.configuracao.limites = configuracaoDTO.limites;
  };

  engine.pause = () => {
    engine.configuracao.paused = true;
  };

  engine.start = () => {
    engine.configuracao.paused = false;
  };

  engine.setVelocidade = (valor) => {
    if (VELOCIDADES_PERMITIDAS.includes(valor)) engine.velocidade = valor;
    return engine.velocidade;
  };

  // G1 não entra no cálculo do backpressure (vagas/RR), mas ocupa
  // vagas reais de execução no pool (ver tentarIniciarProximos).
  engine.getPoolExecucaoSize = () =>
    [...engine.poolExecucao].filter((p) => p.tipo !== TIPO_FILHO_G).length;

  engine.getUsoAtual = () => {
    const uso = new Map();
    for (const processo of engine.poolExecucao) {
      uso.set(processo.tipo, (uso.get(processo.tipo) ?? 0) + 1);
    }
    return uso;
  };

  engine.getPoolExecucaoAgregado = () => {
    const agregado = new Map();
    for (const processo of engine.poolExecucao) {
      if (!agregado.has(processo.tipo)) agregado.set(processo.tipo, []);
      agregado.get(processo.tipo).push(processo);
    }
    return agregado;
  };

  engine.executaProcesso = (processo) => {
    engine.poolExecucao.add(processo);
    processo.status = Status.AGENDADO;
    engine.filaExecutor.push(processo);
    engine.tentarIniciarProximos();
  };

  engine.tentarIniciarProximos = () => {
    while (
      engine.tarefas.size < engine.configuracao.tamanho_pool &&
      engine.filaExecutor.length > 0
    ) {
      const processo = engine.filaExecutor.shift();
      if (!engine.poolExecucao.has(processo)) continue;
      const thread = criarThread();
      engine.tarefas.add(thread);
      engine.realizaExecucao(processo, thread).finally(() => {
        engine.tarefas.delete(thread);
        engine.tentarIniciarProximos();
      });
    }
  };

  engine.realizaExecucao = async (processo, thread) => {
    await Promise.resolve();
    if (thread.abortado) {
      processo.status = Status.FINALIZADO;
      engine.poolExecucao.delete(processo);
      engine.publicar(TOPICOS.REMOVE, processo);
      return;
    }
    processo.status = Status.EXECUTANDO;
    try {
      await processo.run(
        () => engine.publicar(TOPICOS.UPDATE, processo),
        thread,
      );
    } catch {
      // interrupção (reset) — comportamento equivalente ao Java
    }
    processo.status = Status.FINALIZADO;
    engine.poolExecucao.delete(processo);
    engine.publicar(TOPICOS.REMOVE, processo);
  };

  engine.calculaVagasDisponiveis = () =>
    Math.max(
      0,
      engine.configuracao.tamanho_pool - engine.getPoolExecucaoSize(),
    );

  engine.temProcessosNoBuffer = () =>
    [...engine.buffers.values()].some((buffer) => buffer.length > 0);

  engine.podeEntrarEmExecucao = (tipo, usoAtualDoTipo) => {
    const limiteConfig = engine.configuracao.limites[tipo] ?? 100;
    if (limiteConfig === 0) return false;
    const limiteGlobal = Math.floor(
      engine.configuracao.tamanho_pool * (limiteConfig / 100.0),
    );
    return usoAtualDoTipo < limiteGlobal;
  };

  engine.getProcessoDoBuffer = (tipo) => engine.buffers.get(tipo)?.shift();

  engine.getProcessoDaFila = (tipo) => engine.filas.get(tipo)?.shift();

  engine.adicionaProcessoAoBuffer = (processo) => {
    processo.status = Status.EM_BUFFER;
    engine.obterBuffer(processo.tipo).push(processo);
  };

  engine.podeEntrarNoBuffer = (tipo) => {
    const buffer = engine.buffers.get(tipo) ?? [];
    const fila = engine.filas.get(tipo) ?? [];
    return (
      buffer.length < (engine.configuracao.prioridades[tipo] ?? 1) &&
      fila.length > 0
    );
  };

  engine.realizaBuferizacao = async () => {
    const geracao = engine.geracao;
    const tipos = [...engine.filas.keys()].sort();
    if (tipos.length === 0) return;
    for (const tipo of tipos) {
      if (geracao !== engine.geracao) return;
      const fila = engine.filas.get(tipo);
      if (fila?.length > 0 && !engine.buffered.get(tipo)) {
        while (engine.podeEntrarNoBuffer(tipo)) {
          if (geracao !== engine.geracao) return;
          const processo = engine.getProcessoDaFila(tipo);
          if (processo) {
            engine.adicionaProcessoAoBuffer(processo);
            engine.publicar(TOPICOS.UPDATE, processo);
            try {
              await dormir(WAIT_BP_MS);
            } catch {
              return;
            }
          }
        }
        engine.buffered.set(tipo, true);
      }
    }
  };

  engine.tentaDistribuirVaga = (tipos, ultimoIndice) => {
    const n = tipos.length;
    if (n === 0) return null;
    for (let i = 1; i <= n; i++) {
      const indiceAtual = (ultimoIndice + i) % n;
      const tipo = tipos[indiceAtual];
      const usoAtual = engine.getUsoAtual();
      const buffer = engine.buffers.get(tipo);
      if (
        buffer != null &&
        buffer.length > 0 &&
        engine.podeEntrarEmExecucao(tipo, usoAtual.get(tipo) ?? 0)
      ) {
        const processo = engine.getProcessoDoBuffer(tipo);
        if (processo) {
          engine.executaProcesso(processo);
          const bufferVazio = engine.buffers.get(tipo).length === 0;
          if (bufferVazio) {
            engine.buffered.set(tipo, false);
          }
          engine.publicar(TOPICOS.UPDATE, processo);
          return bufferVazio ? indiceAtual : ultimoIndice;
        }
      }
    }
    return null;
  };

  engine.dispachaParaExecucao = async () => {
    const vagasDisponiveis = engine.calculaVagasDisponiveis();
    if (vagasDisponiveis > 0 && engine.temProcessosNoBuffer()) {
      const geracao = engine.geracao;
      let ultimoIndice = engine.indiceRoundRobin;
      const tipos = [...engine.buffers.keys()].sort();
      for (let i = 0; i < vagasDisponiveis; i++) {
        if (geracao !== engine.geracao) return;
        const novoIndice = engine.tentaDistribuirVaga(tipos, ultimoIndice);
        if (novoIndice === null) break;
        ultimoIndice = novoIndice;
        // pausa entre vagas para dar tempo de acompanhar a troca
        // buffer -> execução na apresentação (waitBP do Java)
        await dormir(WAIT_DISPATCH_MS);
      }
      engine.indiceRoundRobin = ultimoIndice;
    }
  };

  engine.getProcessos = () => {
    const unicos = new Map();
    for (const lista of engine.getPoolExecucaoAgregado().values()) {
      for (const processo of lista) unicos.set(processo.id, processo);
    }
    for (const fila of engine.filas.values()) {
      for (const processo of fila) unicos.set(processo.id, processo);
    }
    for (const buffer of engine.buffers.values()) {
      for (const processo of buffer) unicos.set(processo.id, processo);
    }
    const agrupado = {};
    for (const processo of unicos.values()) {
      if (!agrupado[processo.tipo]) agrupado[processo.tipo] = [];
      agrupado[processo.tipo].push(serializar(processo));
    }
    return agrupado;
  };

  engine.montaStatus = () => ({
    processos: engine.getProcessos(),
    velocidade: engine.velocidade,
    configuracao: {
      tamanho_pool: engine.configuracao.tamanho_pool,
      prioridades: { ...engine.configuracao.prioridades },
      limites: { ...engine.configuracao.limites },
      paused: engine.configuracao.paused,
    },
  });

  engine.armazenaConsumoPool = () => {
    if (engine.configuracao.paused) return;
    const agora = new Date().toISOString();
    const linhas = [];
    for (const [tipo, statusMap] of engine.getPoolExecucaoAgregado()) {
      const porStatus = new Map();
      for (const processo of statusMap) {
        porStatus.set(
          processo.status,
          (porStatus.get(processo.status) ?? 0) + 1,
        );
      }
      for (const [status, quantidade] of porStatus) {
        linhas.push({ timestamp: agora, tipo, status, quantidade });
      }
    }
    if (linhas.length > 0) {
      engine.consumo.push(...linhas);
    } else {
      engine.consumo.push({
        timestamp: agora,
        tipo: null,
        status: null,
        quantidade: 0,
      });
    }
    const corte = Date.now() - JANELA_GRAFICO_MS;
    engine.consumo = engine.consumo.filter(
      (linha) => Date.parse(linha.timestamp) >= corte,
    );
  };

  engine.sendConsumoPool = () => {
    if (engine.configuracao.paused) return;
    const corte = new Date(Date.now() - JANELA_GRAFICO_MS).toISOString();
    const dados = engine.consumo
      .filter((linha) => linha.timestamp >= corte)
      .map((linha) => ({ ...linha }));
    bus.publicar(TOPICOS.DATA, dados);
  };

  engine.reset = () => {
    engine.geracao += 1;
    engine.filas = new Map();
    engine.buffers = new Map();
    engine.buffered = new Map();
    engine.poolExecucao = new Set();
    engine.filaExecutor = [];
    const tarefas = [...engine.tarefas];
    engine.tarefas.clear();
    tarefas.forEach((thread) => thread.interruptar());
    engine.configuracao.prioridades = {};
    engine.configuracao.limites = {};
    engine.configuracao.paused = false;
    engine.velocidade = VELOCIDADE_RESET;
    engine.indiceRoundRobin = 0;
    engine.consumo = [];
  };

  engine.tickEscalonador = async () => {
    if (!engine.configuracao.paused) {
      await engine.dispachaParaExecucao();
      await engine.realizaBuferizacao();
    }
  };

  engine.iniciar = () => {
    if (engine.rodando) return;
    engine.rodando = true;

    (async () => {
      while (engine.rodando) {
        try {
          await engine.tickEscalonador();
        } catch {
          // mantém o loop vivo, como o scheduler do Spring
        }
        await dormir(TICK_ESCALONADOR_MS);
      }
    })();

    (async () => {
      await dormir(500);
      while (engine.rodando) {
        try {
          engine.armazenaConsumoPool();
        } catch {
          // ignora
        }
        await dormir(INTERVALO_CONSUMO_MS);
      }
    })();

    (async () => {
      await dormir(1000);
      while (engine.rodando) {
        try {
          engine.sendConsumoPool();
        } catch {
          // ignora
        }
        await dormir(INTERVALO_CONSUMO_MS);
      }
    })();
  };

  engine.parar = () => {
    engine.rodando = false;
  };

  return engine;
};
