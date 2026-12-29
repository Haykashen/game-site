import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
/** Hashed assets are cached independently; route modules load on demand. */
export default defineConfig({
  plugins: [react()],
  server: {
    // In development the frontend talks to the API through the Vite proxy, so
    // session cookies are same-origin and the client needs no separate API URL.
    proxy: {
      '/api': 'http://localhost:3001',
      '/uploads': 'http://localhost:3001',
    },
  },
  build: {
    target: 'es2022',
    manifest: true,
    cssCodeSplit: true,
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {name: 'react-vendor', test: /node_modules[\\/](?:react|react-dom|react-router|react-router-dom|scheduler)[\\/]/},
            {name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/},
          ],
        },
      },
    },
  },
});
