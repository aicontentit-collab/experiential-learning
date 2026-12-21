import { resolve } from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { localLeaderboardApiPlugin } from './server/localApiPlugin.js';

export default defineConfig({
  plugins: [react(), localLeaderboardApiPlugin()],
  publicDir: false,
  build: {
    rollupOptions: {
      input: {
        portal: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        login: resolve(import.meta.dirname, 'login.html')
      }
    }
  }
});
