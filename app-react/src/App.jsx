import { createTheme, ThemeProvider } from "@mui/material/styles";
import Dashboard from "./components/Dashboard/Dashboard";
import CssBaseline from "@mui/material/CssBaseline";
function App() {
  const darkTheme = createTheme({
    palette: {
      mode: "dark", // Aqui é onde a mágica acontece
    },
  });
  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <Dashboard />
    </ThemeProvider>
  );
}

export default App;
