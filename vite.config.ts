import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

// The app is published to GitHub Pages under /motion-studio/.
export default defineConfig({
  root: 'web',
  base: process.env.VITE_BASE ?? '/motion-studio/',
  publicDir: '../public',
  plugins: [react()],
  build: {
    outDir: '../docs',
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
