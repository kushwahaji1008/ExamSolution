import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router-dom')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/@tanstack/react-query') || id.includes('node_modules/axios') || id.includes('node_modules/zustand')) {
            return 'query-vendor';
          }
          if (id.includes('node_modules/pdfjs-dist')) {
            return 'pdf-vendor';
          }
          if (id.includes('node_modules/@microsoft/signalr')) {
            return 'signalr-vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5099',
        changeOrigin: true,
      },
      '/hubs': {
        target: 'http://localhost:5099',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
