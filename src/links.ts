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

// Ask before a large response reaches the viewer. The parser only checks the archive later.
export const promptMiB = 64
const promptBytes = promptMiB * 1024 * 1024
export type LargeFileChoice = 'open' | 'download' | 'cancel'

export async function download(
  link: DocumentLink,
  signal: AbortSignal,
  choose: (declaredBytes: number | null) => Promise<LargeFileChoice>,
) {
  const timeout = new AbortController()
  let remaining = 30_000
  const started = performance.now()
  let timer = setTimeout(() => timeout.abort(), remaining)
  const transfer = AbortSignal.any([signal, timeout.signal])
  let choice: LargeFileChoice | undefined

  // Pause consumption and the network timeout while the user decides.
  async function confirmSize(declaredBytes: number | null) {
    transfer.throwIfAborted()
    clearTimeout(timer)
    remaining -= performance.now() - started
    const action = await choose(declaredBytes)
    if (action === 'cancel') throw new DOMException('Cancelled', 'AbortError')
    transfer.throwIfAborted()
    timer = setTimeout(() => timeout.abort(), Math.max(0, remaining))
    return action
  }

  try {
    const response = await fetch(link.url, {
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: transfer,
    })
    if (!response.ok || !response.body) throw new Error('Download failed')
    const declared = Number(response.headers.get('Content-Length'))
    if (declared > promptBytes) {
      try {
        choice = await confirmSize(declared)
      } catch (error) {
        await response.body.cancel().catch(() => {})
        throw error
      }
    }

    // Count actual bytes even with absent or inaccurate headers. Backpressure
    // keeps the same response alive without issuing a second, possibly signed, GET.
    let received = 0
    const checked = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
      async transform(chunk, controller) {
        received += chunk.byteLength
        if (!choice && received > promptBytes) choice = await confirmSize(null)
        controller.enqueue(chunk)
      },
    }), { signal: transfer })
    const blob = await new Response(checked).blob()
    transfer.throwIfAborted()
    return { file: new File([blob], link.name), action: choice ?? 'open' }
  } finally {
    clearTimeout(timer)
  }
}
