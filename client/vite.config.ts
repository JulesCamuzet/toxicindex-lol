import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // ws: also forward the WebSocket (/api/live).
    proxy: { '/api': { target: 'http://localhost:3001', ws: true } },
  },
});
