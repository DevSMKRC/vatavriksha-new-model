import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// React + TS + Vite (PRD §5.1). NOT Next.js.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // dev convenience; API base configured via VITE_API_BASE_URL
      '/api': { target: process.env.VITE_API_BASE_URL ?? 'http://localhost:3000', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: true },
  // No secrets here. Only VITE_* non-secrets are exposed to the browser.
});
