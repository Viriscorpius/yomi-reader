import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "./",
  optimizeDeps: {
    entries: ["index.html"],
  },
  plugins: [react],
});
