import { afterAll, describe, expect, it } from "vitest";
import { axios, Client, SockJS } from "./local.js";
import { engine } from "../engine/singleton.js";
import { TOPICOS } from "../engine/bus.js";

engine.parar();

afterAll(() => {
  engine.parar();
});

describe("adaptador local (substitui REST + WebSocket)", () => {
  it("GET /status devolve processos e configuração", async () => {
    const resposta = await axios.get("/backpressure/status");

    expect(resposta.data).toHaveProperty("processos");
    expect(resposta.data).toHaveProperty("configuracao");
    expect(resposta.data.configuracao.tamanho_pool).toBe(10);
  });

  it("POST /simulacao enfileira e aparece no status", async () => {
    await axios.post("/backpressure/simulacao", [
      { tipo: "A" },
      { tipo: "B" },
      { tipo: "A" },
    ]);

    const { data } = await axios.get("/backpressure/status");
    expect(data.processos.A).toHaveLength(2);
    expect(data.processos.B).toHaveLength(1);
    expect(data.processos.A[0].status).toBe("ENFILEIRADO");
  });

  it("POST /pause e /start alternam o paused no status", async () => {
    await axios.post("/backpressure/pause");
    let { data } = await axios.get("/backpressure/status");
    expect(data.configuracao.paused).toBe(true);

    await axios.post("/backpressure/start");
    ({ data } = await axios.get("/backpressure/status"));
    expect(data.configuracao.paused).toBe(false);
  });

  it("POST /velocidade altera a velocidade no status e ignora valor fora da lista", async () => {
    await axios.post("/backpressure/velocidade", { velocidade: 2 });
    let { data } = await axios.get("/backpressure/status");
    expect(data.velocidade).toBe(2);

    await axios.post("/backpressure/velocidade", { velocidade: 3 });
    ({ data } = await axios.get("/backpressure/status"));
    expect(data.velocidade).toBe(2);
  });

  it("POST /configuracao aplica prioridades e limites", async () => {
    await axios.post("/backpressure/configuracao", {
      tamanho_pool: 10,
      prioridades: { A: 2 },
      limites: { A: 50 },
      paused: false,
    });

    const { data } = await axios.get("/backpressure/status");
    expect(data.configuracao.prioridades).toEqual({ A: 2 });
    expect(data.configuracao.limites).toEqual({ A: 50 });
  });

  it("POST /reset limpa os processos e volta a velocidade para 1", async () => {
    await axios.post("/backpressure/reset");

    const { data } = await axios.get("/backpressure/status");
    expect(Object.keys(data.processos)).toHaveLength(0);
    expect(data.configuracao.prioridades).toEqual({});
    expect(data.velocidade).toBe(1);
  });

  it("Cliente STOMP local recebe add-prc ao enfileirar", async () => {
    const recebidos = [];
    const client = new Client({
      onConnect: () => {
        client.subscribe(TOPICOS.ADD, (mensagem) =>
          recebidos.push(JSON.parse(mensagem.body)),
        );
      },
    });
    client.activate();

    await axios.post("/backpressure/adicionar", { tipo: "C" });

    expect(recebidos).toHaveLength(1);
    expect(recebidos[0]).toMatchObject({ tipo: "C", status: "ENFILEIRADO" });
    client.deactivate();
  });

  it("SockJS local é um placeholder utilizável", () => {
    const socket = new SockJS();
    expect(typeof socket.close).toBe("function");
    socket.close();
  });

  it("rejeita endpoints desconhecidos", async () => {
    await expect(axios.get("/desconhecido")).rejects.toThrow();
    await expect(axios.post("/desconhecido", {})).rejects.toThrow();
  });
});
