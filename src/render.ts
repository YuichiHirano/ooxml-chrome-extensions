import type { Format } from './formats'

export async function render(host: HTMLElement, kind: Format, bytes: ArrayBuffer) {
  // Document links are inert. A document cannot navigate the extension or open a tab.
  const options = { onHyperlinkClick: () => {}, enableTextSelection: true }
  const load = { mode: 'worker' as const }
  switch (kind) {
    case 'docx': {
      const { DocxDocument, DocxScrollViewer } = await import('@silurus/ooxml/docx')
      const engine = await DocxDocument.load(bytes, load)
      const view = DocxScrollViewer.fromDocument(host, engine, options)
      return { view, dispose() { view.destroy(); engine.destroy() } }
    }
    case 'pptx': {
      const { PptxPresentation, PptxScrollViewer } = await import('@silurus/ooxml/pptx')
      const engine = await PptxPresentation.load(bytes, load)
      const view = PptxScrollViewer.fromPresentation(host, engine, options)
      return { view, dispose() { view.destroy(); engine.destroy() } }
    }
    case 'xlsx': {
      const { XlsxViewer } = await import('@silurus/ooxml/xlsx')
      const view = new XlsxViewer(host, { ...options, ...load })
      try {
        await view.load(bytes)
        return { view, dispose() { view.destroy() } }
      } catch (error) {
        view.destroy()
        throw error
      }
    }
  }
}
