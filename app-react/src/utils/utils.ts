export const agrupaDados = (data: Record<string, any>[]) =>
  data.reduce((acc, item) => {
    const { timestamp, tipo, status, quantidade } = item;

    // Se o tipo ainda não existe no acumulador, inicializa com 0
    if (!acc[timestamp]) {
      acc[timestamp] = {};
    }
    if (!acc[timestamp][tipo]) {
      acc[timestamp][tipo] = 0;
    }

    if (!acc[timestamp][status]) {
      acc[timestamp][status] = 0;
    }

    if (!acc[timestamp]["total"]) {
      acc[timestamp]["total"] = 0;
    }

    acc[timestamp][tipo] += quantidade;
    acc[timestamp][status] += quantidade;
    acc[timestamp]["total"] += quantidade;
    return acc;
  }, {});
