import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

// Trang web Andy Hub. "single": gói thành 1 file HTML (mở trực tiếp hoặc đưa lên GitHub Pages).
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), ...(mode === "single" ? [viteSingleFile()] : [])],
  build: { outDir: mode === "single" ? "dist-single" : "dist", emptyOutDir: true, target: "es2020" },
}));
