import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import Paper from "@mui/material/Paper";
import Snackbar from "@mui/material/Snackbar";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { axios } from "../../api/local";

const Configuracoes = ({ handleUpdateConfiguracao, configuracao }) => {
  const [tamanhoPool, setTamanhoPool] = useState(0);
  const [prioridade, setPrioridade] = useState({});
  const [limite, setLimite] = useState({});

  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState({});
  const [openSuccess, setOpenSuccess] = useState(false);
  const [openFailed, setOpenFaliled] = useState(false);
  const [enviandoConfiguracao, setEnviandoConfiguracao] = useState(false);

  const tiposProcesso = [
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
    setQuantidade(5);
    setError({});
    forceReload();
  };

  const montaPayload = () => {
    return {
      ...configuracao,
      tamanho_pool: tamanhoPool,
      prioridades: { ...configuracao.prioridades, ...prioridade },
      limites: { ...configuracao.limites, ...limite },
    };
  };

  const handleEnviar = () => {
    if (Object.values(error).some((e) => e)) return;
    setEnviandoConfiguracao(true);
    const payload = montaPayload();
    const BASE_URL =
      import.meta.env.VITE_API_URL || "http://localhost:8080/mvp";
    axios
      .post(`${BASE_URL}/backpressure/configuracao`, payload)
      .then(() => {
        setOpenSuccess(true);
      })
      .catch(() => {
        setOpenFaliled(true);
      })
      .finally(() => {
        setEnviandoConfiguracao(false);
        handleUpdateConfiguracao(payload);
      });
  };

  useEffect(() => {
    if (isNaN(tamanhoPool) || tamanhoPool < 1) {
      setError((prev) => ({ ...prev, tamanhoPool: true }));
    } else {
      setError((prev) => ({ ...prev, tamanhoPool: false }));
    }
  }, [tamanhoPool]);

  useEffect(() => {
    Object.entries(prioridade).forEach(([key, value]) => {
      if (isNaN(value) || value < 0) {
        setError((prev) => ({
          ...prev,
          [`prioridade-${key}`]: true,
        }));
      } else {
        setError((prev) => ({
          ...prev,
          [`prioridade-${key}`]: false,
        }));
      }
    });
  }, [prioridade]);

  useEffect(() => {
    Object.entries(limite).forEach(([key, value]) => {
      if (isNaN(value) || value < 1) {
        setError((prev) => ({
          ...prev,
          [`limite-${key}`]: true,
        }));
      } else {
        setError((prev) => ({
          ...prev,
          [`limite-${key}`]: false,
        }));
      }
    });
  }, [limite]);

  useEffect(() => {
    setTamanhoPool(configuracao.tamanho_pool);
    setReloadKey();
  }, [configuracao]);

  const rowsProcessos = tiposProcesso.map((t) => ({
    name: t.valor,
    prioridade: configuracao.prioridades?.[t.valor] ?? 1,
    limite: configuracao.limites?.[t.valor] ?? 100,
  }));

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
          <Typography component="span">
            Altere as configurações do Backpressure
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <FormControl direction="column" key={reloadKey}>
            <Stack spacing={2} direction="column">
              <TextField
                type="number"
                label="Tamanho do Pool"
                defaultValue={0}
                value={tamanhoPool}
                sx={{ width: "200px" }}
                onChange={(a) =>
                  setTamanhoPool(Number.parseInt(a.target.value))
                }
                error={!!error.tamanhoPool}
                disabled
              />
              <TableContainer component={Paper}>
                <Table sx={{ minWidth: 650 }} aria-label="simple table">
                  <TableHead>
                    <TableRow>
                      <TableCell>Tipo Processo</TableCell>
                      <TableCell align="right">Prioridade</TableCell>
                      <TableCell align="right">Limite (%)</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rowsProcessos.map((row) => (
                      <TableRow
                        key={row.name}
                        sx={{
                          "&:last-child td, &:last-child th": { border: 0 },
                        }}
                      >
                        <TableCell component="th" scope="row">
                          {tiposProcesso.find((t) => t.valor === row.name)
                            ?.nome ?? row.name}
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            type="number"
                            defaultValue={row.prioridade}
                            value={prioridade[row.name] ?? row.prioridade}
                            sx={{ width: "200px" }}
                            onChange={(a) =>
                              Number.parseInt(a.target.value) < 4 &&
                              setPrioridade({
                                ...prioridade,
                                [row.name]: Number.parseInt(a.target.value),
                              })
                            }
                            error={!!error?.[`prioridade-${row.name}`]}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <TextField
                            type="number"
                            defaultValue={row.limite}
                            value={limite[row.name] ?? row.limite}
                            sx={{ width: "200px" }}
                            onChange={(a) =>
                              Number.parseFloat(a.target.value) <= 100 &&
                              setLimite({
                                ...limite,
                                [row.name]: Number.parseFloat(a.target.value),
                              })
                            }
                            error={!!error?.[`limite-${row.name}`]}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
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
                loading={enviandoConfiguracao}
                disabled={
                  Object.values(error).some((e) => e) || enviandoConfiguracao
                }
              >
                Atualizar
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
              Erro ao atualizar configuração!
            </Alert>
          )}
          {openSuccess && (
            <Alert severity="success" variant="filled" sx={{ width: "100%" }}>
              Configuração atualizada com sucesso!
            </Alert>
          )}
        </div>
      </Snackbar>
    </Box>
  );
};

export default Configuracoes;
