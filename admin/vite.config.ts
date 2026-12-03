import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: here,
  base: "/admin/",
  plugins: [react(), tailwindcss()],
  build: { outDir: path.join(here, "dist"), emptyOutDir: true, sourcemap: false },
  server: { port: 5174, proxy: { "/api": "http://localhost:8788" } },
});
