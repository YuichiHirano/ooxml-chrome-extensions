import { documentLink, download, promptMiB, type LargeFileChoice } from './links'

function saveFile(file: File) {
  // Save only the response body, without creating an OOXML viewer or requesting
  // access to the browser's download history.
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(file)
  anchor.download = file.name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 60_000)
}

export async function openRemote(open: (file: File) => Promise<void>, notify: (message: string) => void) {
  const ticket = location.hash.slice(1)
  if (!ticket) return
  const raw = await chrome.runtime.sendMessage({ type: 'claim', ticket }).catch(() => null)
  history.replaceState(null, '', location.pathname)
  const parsed = documentLink(raw)
  if (!parsed) return notify('Choose a direct HTTPS link ending in .docx, .xlsx or .pptx.')

  const link = parsed
  const dialog = document.querySelector<HTMLDialogElement>('#source')!
  const title = dialog.querySelector('h2')!
  const button = (id: string) => dialog.querySelector<HTMLButtonElement>('#' + id)!
  const allow = button('allow')
  const cancel = button('cancel')
  const preview = button('preview')
  const save = button('download')
  const description = dialog.querySelector('p')!
  const access = { origins: [link.pattern] }
  const controller = new AbortController()
  const host = link.url.host
  dialog.querySelector('strong')!.textContent = link.name
  description.textContent = 'Allow HTTPS access to ' + link.url.hostname +
    ' to open this file. Chrome remembers access for this host until revoked in extension settings.'
  const permitted = await chrome.permissions.contains(access)
  allow.hidden = permitted
  dialog.showModal()
  dialog.oncancel = cancel.onclick = () => {
    controller.abort()
    dialog.close()
  }

  function choose(declared: number | null): Promise<LargeFileChoice> {
    title.textContent = 'Large file'
    const size = declared ? ' (about ' + Math.ceil(declared / 1024 / 1024) + ' MiB)' : ''
    description.textContent = 'This file from ' + host + ' exceeds ' + promptMiB + ' MiB' + size +
      '. Opening it may use a lot of memory. Download to save it without opening.'
    preview.hidden = save.hidden = false
    cancel.focus()
    return new Promise(resolve => {
      const abort = () => resolve('cancel')
      controller.signal.addEventListener('abort', abort, { once: true })
      function select(action: 'open' | 'download') {
        controller.signal.removeEventListener('abort', abort)
        preview.hidden = save.hidden = true
        title.textContent = action === 'open' ? 'Opening file' : 'Saving file'
        description.textContent = 'Receiving data from ' + host + '…'
        resolve(action)
      }
      preview.onclick = () => select('open')
      save.onclick = () => select('download')
    })
  }

  allow.onclick = async () => {
    allow.disabled = true
    const granted = await chrome.permissions.request(access).catch(() => false)
    if (granted) await start()
    else {
      dialog.close()
      notify('Access denied. You can still open the file locally.')
    }
  }

  async function start() {
    allow.hidden = true
    description.textContent = 'Receiving data from ' + host + '…'
    try {
      const { file, action } = await download(link, controller.signal, choose)
      dialog.close()
      if (controller.signal.aborted) return
      if (action === 'download') saveFile(file)
      else await open(file)
    } catch {
      dialog.close()
      if (!controller.signal.aborted) {
        notify('Cannot download this file. Check access or download it yourself and open it locally.')
      }
    }
  }
  if (permitted) await start()
}
