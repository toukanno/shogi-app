import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // リポジトリ直下の index.html は GitHub Pages の将棋として配信される。
  root: 'web',
  publicDir: '../public',
  resolve: {
    alias: {
      '/src': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [react()],
  server: { port: 3000 },
  build: {
    target: 'es2020',
    outDir: '../build',
    emptyOutDir: true,
  },
});
