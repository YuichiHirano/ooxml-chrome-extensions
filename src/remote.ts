import { documentLink, download, DownloadTooLargeError } from './links'

export async function openRemote(open: (file: File) => Promise<void>, notify: (message: string) => void) {
  const ticket = location.hash.slice(1)
  if (!ticket) return
  const raw = await chrome.runtime.sendMessage({ type: 'claim', ticket }).catch(() => null)
  history.replaceState(null, '', location.pathname)
  const link = documentLink(raw)
  if (!link) return notify('Choose a direct HTTPS link ending in .docx, .xlsx or .pptx.')

  const dialog = document.querySelector<HTMLDialogElement>('#source')!
  const allow = dialog.querySelector<HTMLButtonElement>('#allow')!
  const cancel = dialog.querySelector<HTMLButtonElement>('#cancel')!
  const description = dialog.querySelector('p')!
  const access = { origins: [link.pattern] }
  const controller = new AbortController()
  dialog.querySelector('strong')!.textContent = link.name
  description.textContent = 'Allow HTTPS access to ' + link.url.hostname +
    ' to open this file. Chrome remembers access for this host until revoked in extension settings.'
  dialog.showModal()
  dialog.oncancel = cancel.onclick = () => {
    controller.abort()
    dialog.close()
  }

  async function start() {
    allow.disabled = true
    try {
      if (!await chrome.permissions.contains(access)) {
        throw new Error('Permission missing')
      }
      description.textContent = 'Downloading from ' + link!.url.host + '…'
      const file = await download(link!, AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]))
      dialog.close()
      if (!controller.signal.aborted) await open(file)
    } catch (error) {
      dialog.close()
      if (!controller.signal.aborted) {
        notify(error instanceof DownloadTooLargeError
          ? error.message
          : 'Cannot download this file. Check access or download it yourself and open it locally.')
      }
    }
  }

  allow.onclick = async () => {
    const granted = await chrome.permissions.request(access).catch(() => false)
    if (granted) await start()
    else {
      dialog.close()
      notify('Access denied. You can still open the file locally.')
    }
  }
  if (await chrome.permissions.contains(access)) await start()
}
