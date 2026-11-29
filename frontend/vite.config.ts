import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: {
    proxy: {
      // The backend serves the API under /api too: forward unchanged.
      "^/api/": { target: "http://localhost:3000" },
    },
  },
});
