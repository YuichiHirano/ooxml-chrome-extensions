import './settings'
import { openRemote } from './remote'
import { formatOf, inputError } from './formats'
import { controls } from './controls'
import { render, type Session } from './render'

const host = document.querySelector('main')!
const picker = document.querySelector<HTMLInputElement>('input[type=file]')!
const start = document.querySelector<HTMLElement>('#start')!
const filename = document.querySelector<HTMLElement>('#filename')!
const status = document.querySelector<HTMLElement>('#status')!
const openButton = document.querySelector<HTMLButtonElement>('header .open')!
let current: Session | undefined
const toolbar = controls(() => current)
let busy = false

function notify(message: string) {
  status.textContent = message
  status.hidden = !message
}

function reset() {
  toolbar.hide()
  current?.dispose()
  current = undefined
  host.replaceChildren()
  delete host.dataset.format
  filename.textContent = ''
  document.title = 'OOXML Viewer'
}

async function openFile(file: File) {
  if (busy) return
  const problem = inputError(file.name, file.size)
  if (problem) return notify(problem)
  const format = formatOf(file.name)!
  // Once a file is selected, disallow network connections for the lifetime of this tab.
  if (!document.querySelector("meta[http-equiv]")) {
    const policy = document.createElement("meta")
    policy.httpEquiv = "Content-Security-Policy"
    policy.content = "connect-src 'self'"
    document.head.append(policy)
  }
  busy = true
  notify('Opening file…')
  reset()
  start.hidden = true
  host.hidden = false
  openButton.disabled = true
  try {
    toolbar.show(format)
    openButton.hidden = false
    current = await render(host, format, await file.arrayBuffer(), toolbar.refresh)
    toolbar.refresh()
    filename.textContent = file.name
    document.title = file.name + ' · OOXML Viewer'
    host.dataset.format = format
    notify(current.view.partFailures.length ? 'Some parts could not be displayed.' : '')
  } catch {
    reset()
    notify('Cannot open this file. It may be damaged, encrypted or unsupported.')
  } finally {
    busy = false
    openButton.disabled = false
    host.hidden = openButton.hidden = !current
    start.hidden = !!current
  }
}

document.querySelectorAll('.open').forEach(button => {
  button.addEventListener('click', () => picker.click())
})
picker.onchange = () => {
  const file = picker.files?.[0]
  picker.value = ''
  if (file) void openFile(file)
}
document.ondragover = event => {
  event.preventDefault()
  if (!busy && event.dataTransfer?.types.includes('Files')) document.body.classList.add('dragging')
}
document.ondragleave = event => {
  if (!event.relatedTarget) document.body.classList.remove('dragging')
}
document.ondrop = event => {
  event.preventDefault()
  document.body.classList.remove('dragging')
  const files = event.dataTransfer?.files
  if (files?.length === 1) void openFile(files[0])
  else notify('Drop one document at a time.')
}

void openRemote(openFile, notify)
