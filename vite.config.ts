import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so assets work on GitHub Pages project site
  // https://danielvodnansky.github.io/Crowd-runner/
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
});
