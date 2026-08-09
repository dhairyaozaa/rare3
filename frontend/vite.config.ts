import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const apiTarget = process.env.VITE_API_TARGET || "http://localhost:8000";
const ngrokUrl = process.env.VITE_NGROK_URL;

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
    host: "0.0.0.0", // Allow external access for ngrok
    // ngrok tunnels send the tunnel hostname (e.g. xxx.ngrok-free.app) as
    // the Host header; Vite blocks unknown hosts by default (403).
    allowedHosts: [".ngrok-free.app", ".ngrok-free.dev", ".ngrok.io"],
    proxy: {
      "/api": { target: apiTarget, changeOrigin: true },
      "/uploads": { target: apiTarget, changeOrigin: true },
      "/health": { target: apiTarget, changeOrigin: true },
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
