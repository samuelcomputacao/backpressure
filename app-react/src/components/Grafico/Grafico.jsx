import Box from "@mui/material/Box";
import {
  ChartsContainer,
  ChartsReferenceLine,
  ChartsXAxis,
  ChartsYAxis,
  LineChart,
  LinePlot,
} from "@mui/x-charts";
import { cores } from "../../utils/constants";
import QueryStatsIcon from "@mui/icons-material/QueryStats";

const Grafico = ({ data, x, title }) => {
  const newData = x.reduce((acc, chave) => {
    acc[chave] = Object.values(data)
      .map((d) => d[chave])
      .map((i) => i ?? 0);
    return acc;
  }, {});

  newData.xAxis = Object.keys(data)
    .sort()
    .map((_, i) => i);

  const series = x.map((chave, index) => {
    return {
      data: newData[chave] ?? [0],
      label: chave.toLowerCase(),
      type: "line",
      showMark: false,
      color: cores[index % cores.length],
    };
  });

  return (
    <div className="secao">
      <h2>
        <QueryStatsIcon /> {title}
      </h2>
      <Box sx={{ width: "100%", height: 300, marginBottom: "20px" }}>
        <LineChart
          series={series ?? []}
          xAxis={[
            { scaleType: "point", data: newData.xAxis ?? [], height: 28 },
          ]}
          yAxis={[{ width: 50 }]}
          margin={{ right: 24 }}
        ></LineChart>
      </Box>
    </div>
  );
};

export default Grafico;
