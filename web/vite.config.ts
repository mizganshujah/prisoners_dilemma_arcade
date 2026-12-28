import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the build works on GitHub Pages or any static host
  build: { minify: false, sourcemap: false },
});
