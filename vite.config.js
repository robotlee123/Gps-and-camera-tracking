import { defineConfig } from 'vite';
import { viteMockServe } from 'vite-plugin-mock';

export default defineConfig({
  plugins: [
    viteMockServe({
      mockPath: 'mock',
      localEnabled: true,
    }),
  ],
  server: {
    allowedHosts: ['raspimnp1.local']
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        upload: 'upload.html',
      },
    },
  },
});
