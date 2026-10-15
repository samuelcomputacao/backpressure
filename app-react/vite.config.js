import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [react(), viteSingleFile()],
  define: {
    global: "window",
  },
  build: {
    assetsInlineLimit: 1024 * 1024 * 100,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.js"],
  },
});
