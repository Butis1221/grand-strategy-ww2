import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps the build working on GitHub Pages and any static host
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000, target: 'es2022' },
});
