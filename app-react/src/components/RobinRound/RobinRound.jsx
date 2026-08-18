import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import "./RobinRound.css";

const RobinRound = ({ processos }) => {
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
            <hr className="em-buffer" /> Em Buffer
          </span>
          <span className="item-legenda">
            <hr className="em-fila" /> Em Fila
          </span>
        </div>
        <h2>
          <PsychologyOutlinedIcon /> Round Robin
        </h2>
      </div>

      <div className="grid-tipos">
        {Object.keys(processos)
          .filter((p) => p != "G1")
          .sort()
          .slice(0, 100)
          .map((tipo) => {
            const enfileirados =
              processos[tipo]?.filter((p) => p.status === "ENFILEIRADO") || [];
            const emBuffer =
              processos[tipo]?.filter((p) => p.status === "EM_BUFFER") || [];
            return (
              <div className="coluna-tipo">
                <h3>
                  TIPO {tipo} ({emBuffer.length}/
                  {enfileirados.length + emBuffer.length})
                </h3>
                <div className="buffer">
                  {emBuffer.length > 0 ? (
                    renderProcessos(emBuffer.slice(0, 100), () => "p-buffer")
                  ) : (
                    <p className="vazio">Vazio</p>
                  )}
                </div>
                {enfileirados.length > 0 ? (
                  renderProcessos(enfileirados.slice(0, 100), () => "p-fila")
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

export default RobinRound;
