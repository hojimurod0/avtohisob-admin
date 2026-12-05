import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, ".", "");
  const target = env.BACKEND_URL || "http://localhost:4000";
  const proxy = { "/api": { target, changeOrigin: true } };
  return {
    plugins: [react()],
    // Serverda admin panel veb bilan bitta manzilda, `/admin/` ostida turadi (build fayllari ham shu yerda).
    base: command === "build" ? "/admin/" : "/",
    server: { port: 5191, host: true, proxy },
    preview: { port: 4191, proxy },
    build: { outDir: "dist", sourcemap: false },
  };
});
