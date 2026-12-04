import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base ensures assets load correctly on any GitHub Pages repo or subpath
  base: './',
});
