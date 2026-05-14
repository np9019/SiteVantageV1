import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Heavy vendor bundles get their own long-lived chunks.
          mui: ['@mui/material', '@mui/icons-material', '@mui/system'],
          emotion: ['@emotion/react', '@emotion/styled'],
          clerk: ['@clerk/clerk-react'],
          router: ['react-router-dom'],
          dates: ['date-fns'],
        },
      },
    },
    // Per-route lazy chunks are intentionally small; raise the warning a touch
    // so vendor chunks (still <800 kB) don't spam the build log.
    chunkSizeWarningLimit: 800,
  },
});
