import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// Saat pengembangan, /api diteruskan ke backend Express (npm run dev di folder induk).
const proxy = { "/api": { target: "http://127.0.0.1:3000", changeOrigin: true } };

export default defineConfig({
  plugins: [vue()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy },
});
