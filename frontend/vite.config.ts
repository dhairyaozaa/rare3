import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// GitHub Pages serves this project at https://dhairyaozaa.github.io/rare3/,
// so built assets must be prefixed with "/rare3/". The dev server is unaffected.
export default defineConfig({
  base: "/rare3/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    port: 5173,
    host: true,
    // In dev (npm run dev) the browser talks to the Vite server same-origin
    // and these proxies forward /api and /uploads to the local backend,
    // so the storefront works without setting VITE_API_URL.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000", changeOrigin: true },
      "/uploads": { target: "http://127.0.0.1:8000", changeOrigin: true },
    },
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  preview: {
    port: 4173,
    host: true,
  },
});
