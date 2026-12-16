import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// El plugin de Cloudflare ejecuta el Worker (API + D1 local) dentro del servidor de Vite:
// `pnpm dev` levanta todo, igual que en producción, sin proxies ni Docker.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  server: { port: 5173 },
});
