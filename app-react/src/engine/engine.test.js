import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { criarBus, TOPICOS } from "./bus.js";
import {
  criarEngine,
  lerVelocidadeDaUrl,
  Status,
  TAMANHO_POOL_PADRAO,
  FILHOS_G,
  TIPO_FILHO_G,
  VELOCIDADES_PERMITIDAS,
  VELOCIDADE_PADRAO,
  VELOCIDADE_RESET,
  WAIT_DISPATCH_MS,
} from "./engine.js";

const novoEngine = (opcoes = {}) => {
  const bus = criarBus();
  const eventos = [];
  [TOPICOS.ADD, TOPICOS.UPDATE, TOPICOS.REMOVE, TOPICOS.DATA].forEach(
    (topico) => {
      bus.assinar(topico, (mensagem) => {
        eventos.push({ topico, dado: JSON.parse(mensagem.body) });
      });
    },
  );
  const engine = criarEngine(bus, { velocidade: 1000, ...opcoes });
  return { engine, bus, eventos };
};

const enfileira = (engine, tipo, quantidade) => {
  for (let i = 0; i < quantidade; i++) {
    engine.enfileiraProcesso({ tipo });
  }
};

const preencheBuffer = (engine, tipo, quantidade) => {
  for (let i = 0; i < quantidade; i++) {
    const processo = engine.criaProcesso(tipo);
    engine.adicionaProcessoAoBuffer(processo);
  }
};

describe("engine", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  describe("enfileiramento", () => {
    it("atribui ids sequenciais e status ENFILEIRADO, publicando add-prc", () => {
      const { engine, eventos } = novoEngine();
      const p1 = engine.enfileiraProcesso({ tipo: "A" });
      const p2 = engine.enfileiraProcesso({ tipo: "B" });

      expect(p1.id).toBe(1);
      expect(p2.id).toBe(2);
      expect(p1.status).toBe(Status.ENFILEIRADO);
      expect(engine.filas.get("A")).toHaveLength(1);
      expect(engine.filas.get("B")).toHaveLength(1);
      expect(eventos.filter((e) => e.topico === TOPICOS.ADD)).toHaveLength(2);
    });

    it("serializa add-prc no mesmo shape do Java (snake_case)", () => {
      const { engine, eventos } = novoEngine();
      engine.enfileiraProcesso({ tipo: "A" });

      const mensagem = eventos.at(-1).dado;
      expect(mensagem).toMatchObject({
        id: 1,
        tipo: "A",
        status: Status.ENFILEIRADO,
        tempo: 0,
        configuracao: {
          tamanho_pool: TAMANHO_POOL_PADRAO,
          prioridades: {},
          limites: {},
          paused: false,
        },
      });
    });

    it("cria processo G sem expor referência do engine na serialização", () => {
      const { engine } = novoEngine();
      const processoG = engine.enfileiraProcesso({ tipo: "G" });

      expect(JSON.parse(JSON.stringify(processoG)).engine).toBeUndefined();
      expect(processoG.tipo).toBe("G");
    });
  });

  describe("realizaBuferizacao", () => {
    it("move da fila para o buffer respeitando a prioridade padrão 1", async () => {
      const { engine } = novoEngine();
      enfileira(engine, "A", 5);

      await engine.realizaBuferizacao();

      expect(engine.buffers.get("A")).toHaveLength(1);
      expect(engine.filas.get("A")).toHaveLength(4);
      expect(engine.buffers.get("A")[0].status).toBe(Status.EM_BUFFER);
      expect(engine.buffered.get("A")).toBe(true);
    });

    it("respeita a prioridade configurada por tipo", async () => {
      const { engine } = novoEngine();
      engine.configuracao.prioridades = { A: 3 };
      enfileira(engine, "A", 5);

      await engine.realizaBuferizacao();

      expect(engine.buffers.get("A")).toHaveLength(3);
      expect(engine.filas.get("A")).toHaveLength(2);
    });

    it("não move nada enquanto a flag buffered estiver ativa", async () => {
      const { engine } = novoEngine();
      enfileira(engine, "A", 3);

      await engine.realizaBuferizacao();
      expect(engine.buffers.get("A")).toHaveLength(1);

      await engine.realizaBuferizacao();
      expect(engine.buffers.get("A")).toHaveLength(1);
      expect(engine.filas.get("A")).toHaveLength(2);
    });

    it("ordena os tipos alfabeticamente", async () => {
      const { engine } = novoEngine();
      enfileira(engine, "C", 1);
      enfileira(engine, "A", 1);

      await engine.realizaBuferizacao();

      expect(engine.buffers.get("A")).toHaveLength(1);
      expect(engine.buffers.get("C")).toHaveLength(1);
    });
  });

  describe("dispachaParaExecucao", () => {
    it("calcula vagas como tamanho_pool - pool de execução", async () => {
      const { engine } = novoEngine();
      engine.configuracao.tamanho_pool = 3;
      preencheBuffer(engine, "A", 5);

      await engine.dispachaParaExecucao();

      expect(engine.getPoolExecucaoSize()).toBe(3);
      expect(engine.buffers.get("A")).toHaveLength(2);
    });

    it("não conta processos G1 nas vagas de backpressure", () => {
      const { engine } = novoEngine();
      engine.configuracao.tamanho_pool = 2;
      const filho = engine.criaProcesso(TIPO_FILHO_G);
      engine.executaProcesso(filho);

      expect(engine.getPoolExecucaoSize()).toBe(0);
      expect(engine.calculaVagasDisponiveis()).toBe(2);
    });

    it("G1 ocupa vaga real de execução: com pool cheio, novos ficam AGENDADO", async () => {
      vi.useFakeTimers();
      const { engine } = novoEngine({ velocidade: 1 });
      engine.configuracao.tamanho_pool = 2;

      const g1a = engine.criaProcesso(TIPO_FILHO_G);
      const g1b = engine.criaProcesso(TIPO_FILHO_G);
      engine.executaProcesso(g1a);
      engine.executaProcesso(g1b);
      await vi.advanceTimersByTimeAsync(0);

      expect(g1a.status).toBe(Status.EXECUTANDO);
      expect(g1b.status).toBe(Status.EXECUTANDO);

      const a = engine.criaProcesso("A");
      engine.executaProcesso(a);
      await vi.advanceTimersByTimeAsync(0);

      expect(a.status).toBe(Status.AGENDADO);
      expect(engine.tarefas.size).toBe(2);
      expect(engine.filaExecutor).toHaveLength(1);
      expect(engine.getPoolExecucaoSize()).toBe(1);

      vi.useRealTimers();
    });

    it("respeita a cota global por tipo (limite %)", async () => {
      const { engine } = novoEngine();
      engine.configuracao.tamanho_pool = 10;
      engine.configuracao.limites = { A: 50 };
      preencheBuffer(engine, "A", 10);

      await engine.dispachaParaExecucao();

      expect(engine.getPoolExecucaoSize()).toBe(5);
      expect(engine.buffers.get("A")).toHaveLength(5);
    });

    it("bloqueia tipo com limite 0", async () => {
      const { engine } = novoEngine();
      engine.configuracao.limites = { A: 0 };
      preencheBuffer(engine, "A", 2);

      await engine.dispachaParaExecucao();

      expect(engine.getPoolExecucaoSize()).toBe(0);
      expect(engine.buffers.get("A")).toHaveLength(2);
    });

    it("faz round-robin alternando os tipos quando cada vaga esvazia o buffer", async () => {
      const { engine } = novoEngine();
      engine.configuracao.tamanho_pool = 10;
      preencheBuffer(engine, "A", 1);
      preencheBuffer(engine, "B", 1);

      await engine.dispachaParaExecucao();

      const tiposNoPool = [...engine.poolExecucao].map((p) => p.tipo).sort();
      expect(tiposNoPool).toEqual(["A", "B"]);
      expect(engine.indiceRoundRobin).toBe(0);
    });

    it("mantém o ponteiro round-robin entre ticks", async () => {
      const { engine } = novoEngine();
      engine.configuracao.tamanho_pool = 1;

      preencheBuffer(engine, "A", 1);
      preencheBuffer(engine, "B", 1);

      await engine.dispachaParaExecucao();
      const primeiro = [...engine.poolExecucao][0].tipo;
      engine.poolExecucao.clear();

      await engine.dispachaParaExecucao();
      const segundo = [...engine.poolExecucao][0].tipo;

      expect(primeiro).toBe("B");
      expect(segundo).toBe("A");
    });

    it("publica update-prc com status AGENDADO ao despachar", async () => {
      const { engine, eventos } = novoEngine();
      engine.configuracao.tamanho_pool = 1;
      preencheBuffer(engine, "A", 1);

      await engine.dispachaParaExecucao();

      const update = eventos.find((e) => e.topico === TOPICOS.UPDATE);
      expect(update.dado.status).toBe(Status.AGENDADO);
    });

    it("espaça a entrada de cada vaga na execução (pausa visível por processo)", async () => {
      vi.useFakeTimers();
      const { engine } = novoEngine({ velocidade: 1 });
      engine.configuracao.tamanho_pool = 3;
      preencheBuffer(engine, "A", 3);

      const flush = async () => {
        await Promise.resolve();
        await Promise.resolve();
      };

      const promessa = engine.dispachaParaExecucao();
      await vi.advanceTimersByTimeAsync(0);
      await flush();
      expect(engine.getPoolExecucaoSize()).toBe(1);

      await vi.advanceTimersByTimeAsync(WAIT_DISPATCH_MS - 1);
      await flush();
      expect(engine.getPoolExecucaoSize()).toBe(1);

      await vi.advanceTimersByTimeAsync(1);
      await flush();
      expect(engine.getPoolExecucaoSize()).toBe(2);

      await vi.advanceTimersByTimeAsync(WAIT_DISPATCH_MS);
      await flush();
      expect(engine.getPoolExecucaoSize()).toBe(3);

      await vi.advanceTimersByTimeAsync(WAIT_DISPATCH_MS);
      await promessa;
      vi.useRealTimers();
    });
  });

  describe("execução de processos", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    it("ProcessoImpl percorre os 31 passos de 1s (tempo 0 a 31)", async () => {
      const { engine, eventos } = novoEngine({ velocidade: 1 });
      const processo = engine.criaProcesso("A");
      engine.executaProcesso(processo);

      await vi.advanceTimersByTimeAsync(16 * 1000);

      expect(processo.tempo).toBe(16);
      expect(processo.status).toBe(Status.FINALIZADO);
      expect(engine.poolExecucao.size).toBe(0);
      const updates = eventos.filter((e) => e.topico === TOPICOS.UPDATE);
      expect(updates).toHaveLength(16);
      expect(eventos.filter((e) => e.topico === TOPICOS.REMOVE)).toHaveLength(
        1,
      );
    });

    it("pausa congela o avanço do tempo do processo", async () => {
      const { engine } = novoEngine({ velocidade: 1 });
      engine.pause();
      const processo = engine.criaProcesso("A");
      engine.executaProcesso(processo);

      await vi.advanceTimersByTimeAsync(5 * 1000);

      expect(processo.tempo).toBe(0);
      expect(processo.status).toBe(Status.EXECUTANDO);
    });

    it("ProcessoG spawna 30 filhos G1 e aguarda todos terminarem", async () => {
      const { engine, eventos } = novoEngine({ velocidade: 1 });
      engine.enfileiraProcesso({ tipo: "G" });
      const processoG = engine.filas.get("G")[0];
      engine.getProcessoDaFila("G");
      engine.executaProcesso(processoG);

      await vi.advanceTimersByTimeAsync(10 * 1000);

      const filhos = eventos.filter(
        (e) => e.topico === TOPICOS.ADD && e.dado.tipo === TIPO_FILHO_G,
      );
      expect(filhos).toHaveLength(FILHOS_G);
      expect(filhos[0].dado.status).toBe(Status.AGENDADO);
      expect(engine.getPoolExecucaoSize()).toBe(1);

      await vi.advanceTimersByTimeAsync(150 * 1000);

      expect(processoG.status).toBe(Status.FINALIZADO);
      expect(engine.poolExecucao.size).toBe(0);
    });

    it("filhos G1 compartilham o pool global: só tamanho_pool rodam juntos", async () => {
      const { engine } = novoEngine({ velocidade: 1 });
      engine.configuracao.tamanho_pool = 10;
      engine.enfileiraProcesso({ tipo: "G" });
      const processoG = engine.filas.get("G")[0];
      engine.getProcessoDaFila("G");
      engine.executaProcesso(processoG);

      await vi.advanceTimersByTimeAsync(10 * 1000);

      expect(engine.tarefas.size).toBe(10);
      expect(engine.filaExecutor).toHaveLength(FILHOS_G - 9);
      expect(engine.getPoolExecucaoSize()).toBe(1);

      preencheBuffer(engine, "A", 1);
      const a = engine.buffers.get("A")[0];
      const promessaDispatch = engine.dispachaParaExecucao();
      await vi.advanceTimersByTimeAsync(1000);
      await promessaDispatch;
      expect(engine.getPoolExecucaoSize()).toBe(2);
      expect(engine.buffers.get("A")).toHaveLength(0);
      expect(a.status).toBe(Status.AGENDADO);

      await vi.advanceTimersByTimeAsync(150 * 1000);

      expect(engine.tarefas.size).toBe(0);
      expect(engine.filaExecutor).toHaveLength(0);
      expect(processoG.status).toBe(Status.FINALIZADO);
    });

    it("processos aguardam na fila do executor e iniciam quando vaga abre", async () => {
      const { engine } = novoEngine({ velocidade: 1 });
      engine.configuracao.tamanho_pool = 1;

      const p1 = engine.criaProcesso("A");
      const p2 = engine.criaProcesso("B");
      engine.executaProcesso(p1);
      engine.executaProcesso(p2);

      await vi.advanceTimersByTimeAsync(0);

      expect(p1.status).toBe(Status.EXECUTANDO);
      expect(p2.status).toBe(Status.AGENDADO);
      expect(engine.tarefas.size).toBe(1);
      expect(engine.filaExecutor).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(16 * 1000);

      expect(p1.status).toBe(Status.FINALIZADO);
      expect(p2.status).toBe(Status.EXECUTANDO);
      expect(engine.filaExecutor).toHaveLength(0);

      await vi.advanceTimersByTimeAsync(16 * 1000);

      expect(p2.status).toBe(Status.FINALIZADO);
      expect(engine.tarefas.size).toBe(0);
      expect(engine.filaExecutor).toHaveLength(0);
    });
  });

  describe("reset", () => {
    it("limpa filas, buffers, pool e índice, preservando sequência e tamanho do pool", async () => {
      const { engine } = novoEngine();
      engine.alteraConfiguracao({
        tamanho_pool: 7,
        prioridades: { A: 2 },
        limites: { A: 50 },
      });
      enfileira(engine, "A", 5);
      await engine.dispachaParaExecucao();
      await engine.realizaBuferizacao();
      engine.enfileiraProcesso({ tipo: "B" });

      engine.reset();

      expect(engine.filas.size).toBe(0);
      expect(engine.buffers.size).toBe(0);
      expect(engine.poolExecucao.size).toBe(0);
      expect(engine.filaExecutor).toHaveLength(0);
      expect(engine.indiceRoundRobin).toBe(0);
      expect(engine.configuracao.prioridades).toEqual({});
      expect(engine.configuracao.limites).toEqual({});
      expect(engine.configuracao.paused).toBe(false);
      expect(engine.configuracao.tamanho_pool).toBe(7);
      expect(engine.sequencia).toBeGreaterThan(6);

      const proximo = engine.enfileiraProcesso({ tipo: "A" });
      expect(proximo.id).toBeGreaterThan(1);
    });

    it("interrompe processos em execução", async () => {
      vi.useFakeTimers();
      const { engine, eventos } = novoEngine({ velocidade: 1 });
      const processo = engine.criaProcesso("A");
      engine.executaProcesso(processo);

      await vi.advanceTimersByTimeAsync(3 * 1000);
      engine.reset();
      await vi.advanceTimersByTimeAsync(60 * 1000);

      const updatesAposReset = eventos.filter(
        (e) => e.topico === TOPICOS.UPDATE && e.dado.id === processo.id,
      );
      expect(updatesAposReset).toHaveLength(3);
      expect(processo.tempo).toBe(3);
    });
  });

  describe("montaStatus", () => {
    it("agrupa processos por tipo com pool, filas e buffers", () => {
      const { engine } = novoEngine();
      enfileira(engine, "A", 2);
      const bufferizado = engine.criaProcesso("B");
      engine.adicionaProcessoAoBuffer(bufferizado);
      const executando = engine.criaProcesso("C");
      engine.poolExecucao.add(executando);
      executando.status = Status.EXECUTANDO;

      const status = engine.montaStatus();

      expect(status.processos.A).toHaveLength(2);
      expect(status.processos.B).toHaveLength(1);
      expect(status.processos.B[0].status).toBe(Status.EM_BUFFER);
      expect(status.processos.C).toHaveLength(1);
      expect(status.configuracao).toEqual({
        tamanho_pool: TAMANHO_POOL_PADRAO,
        prioridades: {},
        limites: {},
        paused: false,
      });
    });
  });

  describe("configuração", () => {
    it("alteraConfiguracao substitui prioridades e limites e ignora paused", () => {
      const { engine } = novoEngine();
      engine.pause();

      engine.alteraConfiguracao({
        tamanho_pool: 20,
        prioridades: { A: 3 },
        limites: { A: 40 },
        paused: false,
      });

      expect(engine.configuracao.tamanho_pool).toBe(20);
      expect(engine.configuracao.prioridades).toEqual({ A: 3 });
      expect(engine.configuracao.limites).toEqual({ A: 40 });
      expect(engine.configuracao.paused).toBe(true);
    });
  });

  describe("consumo do pool (gráfico)", () => {
    it("grava agregado por tipo e status", () => {
      const { engine } = novoEngine();
      const p1 = engine.criaProcesso("A");
      p1.status = Status.EXECUTANDO;
      const p2 = engine.criaProcesso("A");
      p2.status = Status.AGENDADO;
      const p3 = engine.criaProcesso("B");
      p3.status = Status.EXECUTANDO;
      engine.poolExecucao.add(p1);
      engine.poolExecucao.add(p2);
      engine.poolExecucao.add(p3);

      engine.armazenaConsumoPool();

      expect(engine.consumo).toHaveLength(3);
      expect(
        engine.consumo.map((l) => [l.tipo, l.status, l.quantidade]).sort(),
      ).toEqual([
        ["A", Status.AGENDADO, 1],
        ["A", Status.EXECUTANDO, 1],
        ["B", Status.EXECUTANDO, 1],
      ]);
    });

    it("grava linha zerada quando o pool está vazio", () => {
      const { engine } = novoEngine();

      engine.armazenaConsumoPool();

      expect(engine.consumo).toHaveLength(1);
      expect(engine.consumo[0]).toMatchObject({
        tipo: null,
        status: null,
        quantidade: 0,
      });
    });

    it("não grava nem envia dados enquanto pausado", () => {
      const { engine, eventos } = novoEngine();
      engine.pause();

      engine.armazenaConsumoPool();
      engine.sendConsumoPool();

      expect(engine.consumo).toHaveLength(0);
      expect(eventos.filter((e) => e.topico === TOPICOS.DATA)).toHaveLength(0);
    });

    it("envia o histórico pelo tópico data-prc", () => {
      const { engine, eventos } = novoEngine();
      engine.armazenaConsumoPool();

      engine.sendConsumoPool();

      const data = eventos.filter((e) => e.topico === TOPICOS.DATA);
      expect(data).toHaveLength(1);
      expect(Array.isArray(data[0].dado)).toBe(true);
      expect(data[0].dado[0]).toMatchObject({ quantidade: 0 });
    });
  });

  describe("velocidade", () => {
    it("divide o tempo dos timers pela velocidade", async () => {
      vi.useFakeTimers();
      const { engine } = novoEngine({ velocidade: 4 });

      let resolvido = false;
      const promessa = engine.dormir(1000).then(() => {
        resolvido = true;
      });

      await vi.advanceTimersByTimeAsync(249);
      expect(resolvido).toBe(false);

      await vi.advanceTimersByTimeAsync(1);
      await promessa;
      expect(resolvido).toBe(true);
    });

    it("aceita qualquer velocidade positiva no engine (validação fica na URL)", () => {
      const { engine } = novoEngine({ velocidade: 3 });
      expect(engine.velocidade).toBe(3);
      const invalida = novoEngine({ velocidade: -2 });
      expect(invalida.engine.velocidade).toBe(VELOCIDADE_PADRAO);
      expect(VELOCIDADES_PERMITIDAS).toEqual([0.5, 1, 2, 4]);
    });

    it("lê a velocidade da URL (padrão 0.5 mais lento para apresentação)", () => {
      expect(lerVelocidadeDaUrl("?velocidade=4")).toBe(4);
      expect(lerVelocidadeDaUrl("?velocidade=2")).toBe(2);
      expect(lerVelocidadeDaUrl("?velocidade=1")).toBe(1);
      expect(lerVelocidadeDaUrl("?velocidade=0.5")).toBe(0.5);
      expect(lerVelocidadeDaUrl("?velocidade=3")).toBe(VELOCIDADE_PADRAO);
      expect(lerVelocidadeDaUrl("")).toBe(VELOCIDADE_PADRAO);
      expect(lerVelocidadeDaUrl("?velocidade=abc")).toBe(VELOCIDADE_PADRAO);
    });

    it("setVelocidade só aceita valores permitidos e montaStatus expõe a atual", () => {
      const { engine } = novoEngine();

      expect(engine.setVelocidade(2)).toBe(2);
      expect(engine.montaStatus().velocidade).toBe(2);

      expect(engine.setVelocidade(3)).toBe(2);
      expect(engine.setVelocidade("4")).toBe(2);
      expect(engine.setVelocidade(undefined)).toBe(2);
      expect(engine.velocidade).toBe(2);
    });

    it("reset volta a velocidade para VELOCIDADE_RESET (1)", () => {
      const { engine } = novoEngine();
      engine.setVelocidade(4);

      engine.reset();

      expect(VELOCIDADE_RESET).toBe(1);
      expect(engine.velocidade).toBe(VELOCIDADE_RESET);
      expect(engine.montaStatus().velocidade).toBe(1);
    });
  });

  describe("tick do escalonador", () => {
    it("despacha e bufferiza quando ativo; não faz nada quando pausado", async () => {
      const { engine } = novoEngine();
      enfileira(engine, "A", 4);

      await engine.tickEscalonador();

      expect(engine.buffers.get("A")).toHaveLength(1);
      expect(engine.getPoolExecucaoSize()).toBe(0);

      await engine.tickEscalonador();

      expect(engine.getPoolExecucaoSize()).toBe(1);
      expect(engine.buffers.get("A")).toHaveLength(1);
      expect(engine.filas.get("A")).toHaveLength(2);

      enfileira(engine, "B", 2);
      engine.pause();
      await engine.tickEscalonador();

      expect(engine.filas.get("B")).toHaveLength(2);
      expect(engine.buffers.has("B")).toBe(false);
    });
  });
});
