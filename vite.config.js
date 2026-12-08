import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        portal: resolve(import.meta.dirname, 'index.html'),
        eyewearEntrepreneur: resolve(import.meta.dirname, 'games/eyewear-entrepreneur.html'),
        eyeExplorer: resolve(import.meta.dirname, 'sims/eye-explorer.html'),
        unitEconomics: resolve(import.meta.dirname, 'sims/unit-economics.html')
      }
    }
  }
});
