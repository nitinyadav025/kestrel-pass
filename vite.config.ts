import {defineConfig} from 'vite'

export default defineConfig({
  base:'./',
  // The offline packager embeds the entire renderer and game in one module.
  build:{rollupOptions:{output:{inlineDynamicImports:true}},chunkSizeWarningLimit:800}
})
