import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: { viewer: 'viewer.html', background: 'src/background.ts', intercept: 'src/intercept.ts' },
      output: { entryFileNames: '[name].js' },
    },
  },
})
