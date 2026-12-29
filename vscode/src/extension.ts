import * as vscode from 'vscode'

const formats = ['docx', 'xlsx', 'pptx'] as const
type Format = typeof formats[number]

export function activate(context: vscode.ExtensionContext) {
  const media = vscode.Uri.joinPath(context.extensionUri, 'dist', 'media')
  for (const format of formats) {
    context.subscriptions.push(vscode.window.registerCustomEditorProvider(
      'ooxmlWebPreview.' + format,
      new PreviewProvider(format, media),
      { supportsMultipleEditorsPerDocument: true },
    ))
  }
}

class PreviewProvider implements vscode.CustomReadonlyEditorProvider {
  constructor(private readonly format: Format, private readonly media: vscode.Uri) {}

  openCustomDocument(uri: vscode.Uri): vscode.CustomDocument {
    // Panels own their rendering state. The shared document holds only its URI.
    return { uri, dispose() {} }
  }

  resolveCustomEditor(document: vscode.CustomDocument, panel: vscode.WebviewPanel, token: vscode.CancellationToken) {
    const { webview } = panel
    webview.options = { enableScripts: true, localResourceRoots: [this.media] }
    let disposed = false
    // VS Code can recreate a hidden webview. Read again on each ready signal
    // without retaining file bytes in the extension host between requests.
    const messages = webview.onDidReceiveMessage(async message => {
      if (message !== 'ready' || disposed || token.isCancellationRequested) return
      try {
        const bytes = await vscode.workspace.fs.readFile(document.uri)
        if (disposed || token.isCancellationRequested) return
        await webview.postMessage({
          type: 'document', format: this.format,
          bytes: bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer,
        })
      } catch {
        if (!disposed && !token.isCancellationRequested) {
          await webview.postMessage({ type: 'unreadable' })
        }
      }
    })
    panel.onDidDispose(() => {
      disposed = true
      messages.dispose()
    })
    webview.html = previewHtml(webview, this.media)
  }
}

function previewHtml(webview: vscode.Webview, media: vscode.Uri) {
  const asset = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(media, name)).toString()
  const source = webview.cspSource
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none';
    script-src ${source} 'wasm-unsafe-eval'; worker-src blob:;
    style-src ${source} 'unsafe-inline'; connect-src data: blob:;
    img-src data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'">
  <link rel="stylesheet" href="${asset('assets/webview.css')}">
  <title>OOXML Web Preview</title>
</head>
<body>
  <nav hidden aria-label="Document controls">
    <div id="pages">
      <button id="previous" aria-label="Previous">‹</button>
      <span id="position" aria-live="polite"></span>
      <button id="next" aria-label="Next">›</button>
    </div>
    <button id="out" aria-label="Zoom out">−</button>
    <button id="scale" aria-label="Reset zoom">100%</button>
    <button id="in" aria-label="Zoom in">+</button>
    <button id="fit">Fit width</button>
  </nav>
  <p role="status">Opening document…</p>
  <main aria-label="Document preview"></main>
  <script type="module" src="${asset('webview.js')}"></script>
</body>
</html>`
}
