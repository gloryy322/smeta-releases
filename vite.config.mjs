import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    target: 'chrome87',
    outDir: 'dist/components',
    cssCodeSplit: false,
    lib: {
      entry: 'src/pages/objects/entry.ts',
      formats: ['es'],
      fileName: () => 'object-home.js',
    },
    rollupOptions: {
      output: {
        assetFileNames: asset => (asset.name?.endsWith('.css') ? 'object-home.css' : '[name][extname]'),
      },
    },
  },
})
