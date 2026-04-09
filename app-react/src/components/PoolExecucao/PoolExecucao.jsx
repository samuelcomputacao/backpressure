import React from "react";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import "./PoolExecucao.css";

const PoolExecucao = ({ processos }) => {
  const renderProcessos = (processos, classe) => {
    return processos.map((p, index) => (
      <div className={`processo ${classe(p)}`} key={`${classe(p)}-${index}`}>
        <span>ID: {p.id}</span>
        <span>⏳ {p.tempo ?? 0}s</span>
      </div>
    ));
  };
  return (
    <div className="secao">
      <div className="cabecalho">
        <div className="legenda">
          <span className="item-legenda">
            <hr className="executando" /> Executando
          </span>
          <span className="item-legenda">
            <hr className="agendado" /> Agendado dentro do Pool
          </span>
        </div>
        <h2>
          <SettingsOutlinedIcon />
          Em Execução
        </h2>
      </div>

      <div className="grid-tipos">
        {Object.keys(processos)
          .sort()
          .map((tipo) => {
            const agendados =
              processos[tipo].filter((p) => "AGENDADO" === p.status) || [];

            const executando =
              processos[tipo].filter((p) => "EXECUTANDO" === p.status) || [];

            const todos = agendados
              .concat(executando)
              .sort((a, b) => a.id - b.id);
            return (
              <div className="coluna-tipo">
                <h3>
                  TIPO {tipo} ({executando.length}/{todos.length})
                </h3>
                {todos.length > 0 ? (
                  renderProcessos(todos?.slice(0, 100), (p) =>
                    p.status === "AGENDADO" ? "p-agend" : "p-exec",
                  )
                ) : (
                  <p className="vazio">Vazio</p>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
};

export default PoolExecucao;
