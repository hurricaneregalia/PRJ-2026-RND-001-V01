import { fileURLToPath } from 'node:url';

import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

const jsxInJs = {
  name: 'jsx-in-js',
  enforce: 'pre',
  async transform(code, id) {
    if (!id.endsWith('.js') || id.includes('node_modules')) {
      return null;
    }

    const result = await transformWithOxc(code, id, {
      lang: 'jsx',
      jsx: { runtime: 'automatic' },
    });

    return { code: result.code, map: result.map };
  },
};

export default defineConfig({
  plugins: [jsxInJs, react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    globals: true,
    include: ['**/*.{test,spec}.{js,jsx}'],
  },
});
