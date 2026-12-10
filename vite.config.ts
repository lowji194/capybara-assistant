import {defineConfig} from 'vite'
export default defineConfig({base:'./',build:{assetsInlineLimit:0,rollupOptions:{input:{widget:'src/widget.tsx',studio:'studio.html'},output:{entryFileNames:'[name].js',chunkFileNames:'assets/[name]-[hash].js',assetFileNames:'assets/[name]-[hash][extname]'}}}})
