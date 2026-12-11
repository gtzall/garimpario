import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { apiDevServer } from "./server/dev-plugin";

export default defineConfig(() => ({
  server: {
    port: 5181,
    hmr: { overlay: false },
  },
  plugins: [react(), apiDevServer()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
}));
