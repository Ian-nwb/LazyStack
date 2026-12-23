import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Relative URLs, so the same build works under any path and inside the Android app.
export default defineConfig({
  root: __dirname,
  base: './',
  css: { postcss: path.resolve(__dirname, '../config') },
  plugins: [react()],
  server: { port: 5180, fs: { allow: [path.resolve(__dirname, '..')] } },
  build: {
    outDir: 'dist', emptyOutDir: true, target: 'es2021', chunkSizeWarningLimit: 900,
    // The histories are long texts that hardly change, and React does not change at all, so each gets a file of its own.
    rollupOptions: { output: { manualChunks: id => (/\/data\/(stories\/|dex\.ts|releases\.json)/.test(id) ? 'history' : /node_modules\/(react|react-dom|scheduler)\//.test(id) ? 'react' : undefined) } }
  }
})
