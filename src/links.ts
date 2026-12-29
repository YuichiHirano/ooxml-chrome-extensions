import { formatOf } from './formats'

export function documentLink(raw: unknown) {
  if (typeof raw !== 'string' || !URL.canParse(raw)) return
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.username || url.password || url.hostname.includes('*')) return
  let name: string
  try {
    name = decodeURIComponent(url.pathname.split('/').pop()!)
  } catch {
    return
  }
  if (!formatOf(name) || /[\/\\\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name)) return
  url.hash = ''
  // Chrome host permissions cover all paths and ports on a host.
  return { url, name, pattern: 'https://' + url.hostname + '/*' }
}

export type DocumentLink = NonNullable<ReturnType<typeof documentLink>>

// The viewer's archive limits apply only after the response has been buffered.
const maxDownloadMiB = 64
const maxDownloadBytes = maxDownloadMiB * 1024 * 1024

export class DownloadTooLargeError extends Error {
  constructor() {
    super(`Downloads are limited to ${maxDownloadMiB} MiB. Save the file and open it locally.`)
  }
}

export async function download(link: DocumentLink, signal: AbortSignal) {
  const response = await fetch(link.url, {
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    signal,
  })
  if (!response.ok || !response.body) throw new Error('Download failed')
  if (Number(response.headers.get('Content-Length')) > maxDownloadBytes) {
    await response.body.cancel()
    throw new DownloadTooLargeError()
  }
  const reader = response.body.getReader()
  const chunks: BlobPart[] = []
  let size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxDownloadBytes) {
      await reader.cancel()
      throw new DownloadTooLargeError()
    }
    chunks.push(value)
  }
  return new File(chunks, link.name)
}
