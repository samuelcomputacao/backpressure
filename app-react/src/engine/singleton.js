import { criarBus } from "./bus.js";
import { criarEngine, lerVelocidadeDaUrl } from "./engine.js";

export const bus = criarBus();

export const velocidade = lerVelocidadeDaUrl(
  typeof window !== "undefined" ? window.location.search : "",
);

export const engine = criarEngine(bus, { velocidade });

if (typeof window !== "undefined") {
  window.__backpressure = { engine, bus, velocidade };
}
