import { Client } from "@stomp/stompjs";
import axios from "axios";
import { useEffect, useReducer, useState } from "react";
import SockJS from "sockjs-client";

import FilterListAltIcon from "@mui/icons-material/FilterListAlt";
import Stack from "@mui/material/Stack";
import Configuracoes from "../Configuracoes/Configuracoes";
import Simulador from "../Simulador/Simulador";

import Button from "@mui/material/Button";

import Grafico from "../Grafico/Grafico";
import PoolExecucao from "../PoolExecucao/PoolExecucao";
import RobinRound from "../RobinRound/RobinRound";
import "./Dashboard.css";
import { statusPool, tipos } from "../../utils/constants";
import { agrupaDados } from "../../utils/utils";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080/mvp";
const URL = `${BASE_URL}/backpressure`;
const WS_URL = `${BASE_URL}/ws`;

const Dashboard = () => {
  const [totalEmFila, setTotalEmFila] = useState(0);
  const [totalEmExecucao, setTotalEmExecucao] = useState(0);
  const [poolTotal, setPoolTotal] = useState(0);
  const [paused, setPaused] = useState(false);
  const [configuracao, setConfiguracao] = useState({});

  const [data, setData] = useState({});

  const [reloadKey, setReloadKey] = useState(0);

  const processosReducer = (state, action) => {
    const { processo, processos } = action;
    const tipo = processo?.tipo;
    const listaAtual = state[tipo] || [];

    switch (action.type) {
      case "SET":
        return processos;
      case "ADD":
        return { ...state, [tipo]: [...listaAtual, processo] };

      case "UPDATE":
        return {
          ...state,
          [tipo]: listaAtual.map((p) => (p.id === processo.id ? processo : p)),
        };

      case "REMOVE":
        return {
          ...state,
          [tipo]: listaAtual.filter((p) => p.id !== processo.id),
        };

      default:
        return state;
    }
  };

  const [processos, dispatch] = useReducer(processosReducer, {});

  useEffect(() => {
    setPoolTotal(configuracao.tamanho_pool || 0);
  }, [configuracao]);

  useEffect(() => {
    const subtotal = Object.values(processos).reduce(
      (acc, lista) => {
        lista.forEach((p) => {
          if (
            p.status === "ENFILEIRADO" ||
            p.status === "EXECUTANDO" ||
            p.status === "AGENDADO"
          ) {
            acc[p.status] = (acc[p.status] || 0) + 1;
          }
        });
        return acc;
      },
      { ENFILEIRADO: 0, EXECUTANDO: 0 },
    );

    setTotalEmFila(subtotal["ENFILEIRADO"] || 0);
    setTotalEmExecucao(
      (subtotal["EXECUTANDO"] || 0) + (subtotal["AGENDADO"] || 0),
    );
  }, [processos]);

  const handleAddProcesso = (message) => {
    const processo = JSON.parse(message.body);
    dispatch({ type: "ADD", processo });
  };

  const handleDataProcesso = (message) => {
    const dataRcv = JSON.parse(message.body);
    setData(agrupaDados(dataRcv));
  };

  const handleUpdateProcesso = (message) => {
    const processo = JSON.parse(message.body);
    dispatch({ type: "UPDATE", processo });
  };

  const handleRemoveProcesso = (message) => {
    const processo = JSON.parse(message.body);
    dispatch({ type: "REMOVE", processo });
  };

  useEffect(() => {
    // Busca os tipos de processo ao montar o componente
    axios
      .get(`${URL}/status`)
      .then((response) => {
        const status = response.data;
        setPaused(status.configuracao?.paused);
        setConfiguracao(status.configuracao);
        dispatch({ type: "SET", processos: status.processos });
      })
      .catch((error) => {
        console.error("Erro ao buscar tipos de processo:", error);
      });
  }, []);

  useEffect(() => {
    const socket = new SockJS(WS_URL);
    const stompClient = new Client({
      webSocketFactory: () => socket,
      onConnect: () => {
        console.log("Conectado ao WebSocket");
        stompClient.subscribe("/bp/status", (message) => {
          const status = JSON.parse(message.body);
          // Atualiza os estados com os dados recebidos
          setTotalEmFila(status.total_f);
          setTotalEmExecucao(status.total_p);
          setPoolTotal(status.pool);
          setFila(status.fila);
          setExecutando(status.executando);
          setBuffer(status.buffer);
        });

        stompClient.subscribe("/bp/add-prc", handleAddProcesso);
        stompClient.subscribe("/bp/update-prc", handleUpdateProcesso);
        stompClient.subscribe("/bp/remove-prc", handleRemoveProcesso);
        stompClient.subscribe("/bp/data-prc", handleDataProcesso);
      },
      onDisconnect: () => console.log("Desconectado do WebSocket"),
    });

    stompClient.activate();

    // Limpeza ao desmontar o componente
    return () => stompClient.deactivate();
  }, [configuracao]);

  const handlePause = () => {
    axios
      .post(`${URL}/pause`)
      .then((response) => {
        const status = response.data;
        setPaused(status.configuracao?.paused);
        setConfiguracao(status.configuracao);
        dispatch({ type: "SET", processos: status.processos });
      })
      .catch((error) => {
        console.error("Erro ao buscar tipos de processo:", error);
      });
  };

  const handleStart = () => {
    axios
      .post(`${URL}/start`)
      .then((response) => {
        const status = response.data;
        setPaused(status.configuracao?.paused);
        setConfiguracao(status.configuracao);
        dispatch({ type: "SET", processos: status.processos });
      })
      .catch((error) => {
        console.error("Erro ao buscar tipos de processo:", error);
      });
  };

  const handleReset = () => {
    axios
      .post(`${URL}/reset`)
      .then((response) => {
        const status = response.data;
        setPaused(status.configuracao?.paused);
        setConfiguracao(status.configuracao);
        setData({});
        dispatch({ type: "SET", processos: status.processos });
        setReloadKey((prev) => prev + 1);
      })
      .catch((error) => {
        console.error("Erro ao buscar tipos de processo:", error);
      });
  };

  return (
    <>
      <div className="header">
        <Stack direction="row" spacing={2}>
          <FilterListAltIcon />
          <span>RR BACKPRESSURE SYSTEM</span>
        </Stack>
        <div className="stats">
          <Stack
            spacing={2}
            direction="row"
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <span>
              FILA BANCO:{totalEmFila} | POOL ATIVO:{totalEmExecucao} /{" "}
              {poolTotal}
            </span>
            <Stack spacing={2} direction="row" sx={{ margin: "10px 0px" }}>
              {!paused ? (
                <Button
                  variant="contained"
                  sx={{ backgroundColor: "#4371d6ff", color: "#fff" }}
                  onClick={() => handlePause()}
                >
                  Pause
                </Button>
              ) : (
                <Button
                  variant="contained"
                  sx={{ backgroundColor: "#4371d6ff", color: "#fff" }}
                  onClick={() => handleStart()}
                >
                  Start
                </Button>
              )}

              <Button
                variant="contained"
                sx={{ backgroundColor: "#eb6262ff", color: "#fff" }}
                onClick={() => handleReset()}
              >
                Reset
              </Button>
            </Stack>
          </Stack>
        </div>
      </div>
      <Stack
        direction="column"
        spacing={2}
        sx={{ marginBottom: "20px" }}
        key={`form-${reloadKey}`}
      >
        <Simulador reloadKey={reloadKey} />
        <Configuracoes
          reloadKey={reloadKey}
          configuracao={configuracao}
          handleUpdateConfiguracao={setConfiguracao}
        />
      </Stack>
      <div className="painel-filas">
        <RobinRound processos={processos} />
        <PoolExecucao processos={processos} />
        <Grafico
          data={data}
          title="Quantidade de Processos no dbms scheduler"
          x={["total"]}
        />
        <Grafico
          data={data}
          title="Quantidade de Processos por Tipo"
          x={tipos}
        />
        <Grafico
          data={data}
          title="Quantidade de Processos por Status"
          x={statusPool}
        />
      </div>
    </>
  );
};

export default Dashboard;
