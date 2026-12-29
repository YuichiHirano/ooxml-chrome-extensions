import { defineConfig } from 'vite'

// A webview cannot start a worker from a VS Code resource URL. Use Vite's
// inline module worker loader to create a short-lived blob URL instead.
const webviewWorkers = {
  name: 'ooxml-webview-workers',
  enforce: 'pre',
  transform(code, id) {
    if (!id.includes('/@silurus/ooxml/dist/render-worker-host-')) return
    const path = code.match(/new URL\(["'](\.\/assets\/render-worker-[\w-]+\.js)["']/)?.[1]
    if (!path) this.error('Check the render worker entry in ' + id)
    return `import RenderWorker from '${path}?worker&inline'
            export function createRenderWorker() { return new RenderWorker() }`
  },
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [webviewWorkers],
  worker: { format: 'es' },
  build: {
    outDir: 'vscode/dist/media',
    assetsInlineLimit: file => file.endsWith('.wasm'),
    modulePreload: false,
    rolldownOptions: {
      input: 'vscode/src/webview.ts',
      output: { entryFileNames: 'webview.js', assetFileNames: 'assets/[name][extname]' },
    },
  },
})
