import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import { listItemAvatarClasses } from "@mui/material/ListItemAvatar";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { axios } from "../../api/local";

const Simulador = () => {
  const [tipo, setTipo] = useState("%");
  const [quantidade, setQuantidade] = useState(100);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState({});
  const [openSuccess, setOpenSuccess] = useState(false);
  const [openFailed, setOpenFaliled] = useState(false);
  const [enviandoSimulacao, setEnviandoSimulacao] = useState(false);

  const tiposProcesso = [
    { valor: "%", nome: "Tipo Aleatório" },
    { valor: "A", nome: "Tipo A" },
    { valor: "B", nome: "Tipo B" },
    { valor: "C", nome: "Tipo C" },
    { valor: "D", nome: "Tipo D" },
    { valor: "E", nome: "Tipo E" },
    { valor: "F", nome: "Tipo F" },
    { valor: "G", nome: "Tipo G" },
  ];

  const forceReload = () => {
    setReloadKey((prev) => prev + 1);
  };

  const handleLimpar = () => {
    setTipo("%");
    setQuantidade(100);
    setError({});
    forceReload();
  };

  const montaPayload = () => {
    if (tipo === "%") {
      const tipos = tiposProcesso
        .filter((t) => t.valor !== "%")
        .map((t) => t.valor);

      return Array(quantidade)
        .fill()
        .map(() => {
          const tipoAleatorio = tipos[Math.floor(Math.random() * tipos.length)];
          return {
            tipo: tipoAleatorio,
          };
        });
    } else {
      return Array(quantidade)
        .fill()
        .map(() => ({
          tipo,
        }));
    }
  };

  const handleEnviar = () => {
    if (Object.values(error).some((e) => e)) return;
    setEnviandoSimulacao(true);
    const payload = montaPayload();
    const BASE_URL =
      import.meta.env.VITE_API_URL || "http://localhost:8080/mvp";
    axios
      .post(`${BASE_URL}/backpressure/simulacao`, payload)
      .then(() => {
        setOpenSuccess(true);
      })
      .catch(() => {
        setOpenFaliled(true);
      })
      .finally(() => {
        setEnviandoSimulacao(false);
        handleLimpar();
      });
  };

  useEffect(() => {
    if (isNaN(quantidade) || quantidade < 1) {
      setError((prev) => ({ ...prev, quantidade: true }));
    } else {
      setError((prev) => ({ ...prev, quantidade: false }));
    }
  }, [quantidade]);

  return (
    <Box
      sx={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        marginBottom: "10px",
      }}
    >
      <Accordion
        sx={{
          borderRadius: "15px",
          border: "1px dashed #444",
        }}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreIcon />}
          aria-controls="panel1-content"
          id="panel1-header"
        >
          <Typography component="span">Simule a carga do sistema</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <FormControl direction="column" key={reloadKey}>
            <Stack spacing={2} direction="row">
              <div>
                <InputLabel id="demo-simple-select-helper-label">
                  Tipo do Processo
                </InputLabel>
                <Select
                  labelId="demo-simple-select-helper-label"
                  id="demo-simple-select-helper"
                  value={tipo}
                  label="Tipo de Processo"
                  onChange={(a) => setTipo(a.target.value)}
                  sx={{ width: "200px" }}
                >
                  {tiposProcesso.map((tipo, i) => (
                    <MenuItem key={i} value={tipo.valor}>
                      {tipo.nome}
                    </MenuItem>
                  ))}
                </Select>
              </div>
              <TextField
                type="number"
                label="Quantidade"
                defaultValue="100"
                sx={{ width: "200px" }}
                onChange={(a) => setQuantidade(Number.parseInt(a.target.value))}
                error={!!error.quantidade}
              />
            </Stack>
            <Stack spacing={2} direction="row" sx={{ margin: "10px 0px" }}>
              <Button
                variant="contained"
                sx={{ backgroundColor: "#eb6262ff", color: "#fff" }}
                onClick={handleLimpar}
              >
                Limpar
              </Button>
              <Button
                variant="contained"
                sx={{ backgroundColor: "#4371d6ff", color: "#fff" }}
                onClick={handleEnviar}
                loading={enviandoSimulacao}
                disabled={
                  Object.values(error).some((e) => e) || enviandoSimulacao
                }
              >
                Enviar
              </Button>
            </Stack>
          </FormControl>
        </AccordionDetails>
      </Accordion>
      <Snackbar
        open={openSuccess || openFailed}
        autoHideDuration={1000}
        onClose={() => {
          setOpenSuccess(false);
          setOpenFaliled(false);
        }}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <div>
          {openFailed && (
            <Alert severity="error" variant="filled" sx={{ width: "100%" }}>
              Erro ao enviar processos!
            </Alert>
          )}
          {openSuccess && (
            <Alert severity="success" variant="filled" sx={{ width: "100%" }}>
              Processos enviados com sucesso!
            </Alert>
          )}
        </div>
      </Snackbar>
    </Box>
  );
};

export default Simulador;
