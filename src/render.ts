import type { Format } from './formats'

export async function render(host: HTMLElement, kind: Format, bytes: ArrayBuffer, refresh: () => void) {
  // Document links are inert. A document cannot navigate the extension or open a tab.
  const options = {
    onHyperlinkClick: () => {},
    enableTextSelection: true,
    onVisiblePageChange: refresh,
    onVisibleSlideChange: refresh,
    onScaleChange: refresh,
    onSheetChange: refresh,
  }
  const load = { mode: 'worker' as const }
  switch (kind) {
    case 'docx': {
      const { DocxDocument, DocxScrollViewer } = await import('@silurus/ooxml/docx')
      const engine = await DocxDocument.load(bytes, load)
      const view = DocxScrollViewer.fromDocument(host, engine, options)
      return {
        view,
        position: () => view.topVisiblePage,
        count: () => view.pageCount,
        thumbnail: (index: number) => engine.renderPageToBitmap(index, { width: 108, dpr: 1 }),
        go: (index: number) => view.scrollToPage(index),
        dispose() { view.destroy(); engine.destroy() },
      }
    }
    case 'pptx': {
      const { PptxPresentation, PptxScrollViewer } = await import('@silurus/ooxml/pptx')
      const engine = await PptxPresentation.load(bytes, load)
      const view = PptxScrollViewer.fromPresentation(host, engine, options)
      return {
        view,
        position: () => view.topVisibleSlide,
        count: () => view.slideCount,
        thumbnail: (index: number) => engine.renderSlideToBitmap(index, { width: 108, dpr: 1 }),
        go: (index: number) => view.scrollToSlide(index),
        dispose() { view.destroy(); engine.destroy() },
      }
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

export type Session = Awaited<ReturnType<typeof render>>
