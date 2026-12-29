import { render, type Session } from '../../src/render'
import { formats } from '../../src/formats'
import './webview.css'

declare function acquireVsCodeApi(): { postMessage(message: string): void }

const api = acquireVsCodeApi()
const host = document.querySelector('main')!
const controls = document.querySelector('nav')!
const status = document.querySelector('p')!
const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
let session: Session | undefined
let closed = false

function refresh() {
  if (!session) return
  button('scale').textContent = Math.round(session.view.getScale() * 100) + '%'
  if (!session.count) return
  const index = session.position()
  const count = session.count()
  document.querySelector('#position')!.textContent = (index + 1) + ' / ' + count
  button('previous').disabled = index <= 0
  button('next').disabled = index >= count - 1
}

button('previous').onclick = () => session?.go?.(session.position() - 1)
button('next').onclick = () => session?.go?.(session.position() + 1)
button('out').onclick = () => session?.view.zoomOut()
button('in').onclick = () => session?.view.zoomIn()
button('scale').onclick = () => session?.view.setScale(1)
button('fit').onclick = () => session?.view.fitWidth()

function dispose() {
  session?.dispose()
  session = undefined
  host.replaceChildren()
}
window.addEventListener('pagehide', () => {
  closed = true
  dispose()
})

async function receive({ data }: MessageEvent) {
  if (closed || !['unreadable', 'document'].includes(data?.type)) return
  window.removeEventListener('message', receive)
  if (data.type === 'unreadable') {
    status.textContent = 'Cannot read this file. Check workspace access and reopen the tab.'
    return
  }
  const { format, bytes } = data
  if (!formats.includes(format) || !(bytes instanceof ArrayBuffer) || bytes.byteLength === 0) {
    status.textContent = 'This file is empty or unsupported. Choose a DOCX, XLSX or PPTX document.'
    return
  }
  try {
    document.querySelector<HTMLElement>('#pages')!.hidden = format === 'xlsx'
    controls.hidden = false
    session = await render(host, format, bytes, refresh)
    if (closed) return dispose()
    refresh()
    status.hidden = session.view.partFailures.length === 0
    status.textContent = 'Some parts could not be displayed.'
    host.dataset.format = format
  } catch {
    dispose()
    controls.hidden = true
    status.textContent = 'Cannot display this file. Check for damaged, encrypted or unsupported content.'
  }
}

window.addEventListener('message', receive)
api.postMessage('ready')
