import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const here = import.meta.dirname;

export default defineConfig({
  root: here,
  plugins: [react()],
  // The tests build a second copy with a film of a few seconds.
  resolve: { alias: process.env.CLIPS ? { './clips.ts': process.env.CLIPS } : {} },
  build: {
    outDir: process.env.OUT ?? 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rolldownOptions: { input: ['index', 'judges', 'terms', '404'].map((page) => `${here}/${page}.html`) },
  },
});
