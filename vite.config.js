import { resolve } from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { localLeaderboardApiPlugin } from './server/localApiPlugin.js';

export default defineConfig({
  plugins: [react(), localLeaderboardApiPlugin()],
  build: {
    rollupOptions: {
      input: {
        portal: resolve(import.meta.dirname, 'index.html'),
        admin: resolve(import.meta.dirname, 'admin.html'),
        eyewearEntrepreneur: resolve(import.meta.dirname, 'games/eyewear-entrepreneur.html'),
        littleBotanist: resolve(import.meta.dirname, 'games/little-botanist-garden.html'),
        realBotanyLab: resolve(import.meta.dirname, 'games/real-botany-lab.html'),
        petalMarket: resolve(import.meta.dirname, 'games/petal-market.html'),
        smartFoodShopper: resolve(import.meta.dirname, 'games/smart-food-shopper.html'),
        hydroPower: resolve(import.meta.dirname, 'games/hydro-power-game.html'),
        eyeExplorer: resolve(import.meta.dirname, 'sims/eye-explorer.html'),
        plantExplorer: resolve(import.meta.dirname, 'sims/plant-explorer.html'),
        digestiveExplorer: resolve(import.meta.dirname, 'sims/digestive-explorer.html'),
        digestiveProcess: resolve(import.meta.dirname, 'sims/digestive-process.html'),
        digestiveSkeleton: resolve(import.meta.dirname, 'sims/digestive-skeleton.html'),
        digestiveBody: resolve(import.meta.dirname, 'sims/digestive-body.html'),
        unitEconomics: resolve(import.meta.dirname, 'sims/unit-economics.html')
      }
    }
  }
});
