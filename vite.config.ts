import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import vercel from "./vercel.json";
import { apiDevServer } from "./server/dev-plugin";

export default defineConfig(() => ({
  server: {
    port: 5181,
    hmr: { overlay: false },
  },
  // `npm run preview` answers with the same security headers as production
  preview: { headers: Object.fromEntries(vercel.headers[0].headers.map((h) => [h.key, h.value])) },
  plugins: [react(), apiDevServer()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));
