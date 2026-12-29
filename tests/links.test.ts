import { sitePattern } from '../src/sites'
import { afterEach, expect, test, vi } from 'vitest'
import { documentLink, download } from '../src/links'

const link = documentLink('https://files.example/A%20B.XLSX?key=test#ignored')!

afterEach(() => vi.unstubAllGlobals())

test('accepts only direct HTTPS document paths without embedded credentials', () => {
  expect(link.name).toBe('A B.XLSX')
  expect(link.url.href).toBe('https://files.example/A%20B.XLSX?key=test')
  expect(link.pattern).toBe('https://files.example/*')
  for (const value of ['http://a/b.docx', 'file:///a.docx', 'https://*.example/x.docx', 'https://%2a/x.docx', 'https://user@a/b.xlsx',
    'https://a/?name=b.pptx', 'https://a/a%2fb.docx', 'https://a/%ff.docx', 'bad']) {
    expect(documentLink(value)).toBeUndefined()
  }
})

test('fetches one document without credentials, referrer, cache or redirects', async () => {
  const fetch = vi.fn(async () => new Response('sample'))
  vi.stubGlobal('fetch', fetch)
  const { file } = await download(link, new AbortController().signal, vi.fn())
  expect(file.name).toBe(link.name)
  expect(await file.text()).toBe('sample')
  expect(fetch).toHaveBeenCalledWith(link.url, expect.objectContaining({
    credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
  }))
})

test('rejects failed responses', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 403 }))
  await expect(download(link, new AbortController().signal, vi.fn())).rejects.toThrow('Download failed')
})

test.each([String(64 * 1024 * 1024 + 1), '1', null])(
  'cancels oversized downloads with Content-Length %s',
  async length => {
    const cancel = vi.fn()
    const chunk = new Uint8Array(1024 * 1024)
    let reads = 0
    const body = new ReadableStream({
      pull(controller) {
        if (++reads > 66) controller.close()
        else controller.enqueue(chunk)
      },
      cancel,
    })
    const headers = new Headers()
    if (length) headers.set('Content-Length', length)
    vi.stubGlobal('fetch', async () => new Response(body, { headers }))
    const choose = vi.fn(async () => 'cancel' as const)
    await expect(download(link, new AbortController().signal, choose)).rejects.toMatchObject({ name: 'AbortError' })
    expect(choose).toHaveBeenCalledExactlyOnceWith(Number(length) > 1 ? Number(length) : null)
    expect(cancel).toHaveBeenCalledOnce()
    if (Number(length) > 64 * 1024 * 1024) expect(reads).toBeLessThanOrEqual(1)
    else expect(reads).toBeGreaterThanOrEqual(65)
  },
)

test('automatic opening can only be enabled for an exact HTTPS host', () => {
  expect(sitePattern('https://Files.Example/')).toBe('https://files.example/*')
  for (const raw of ['https://*/', 'https://*.example', 'http://files.example',
    'https://a:8080', 'https://a/b', 'https://alice@a', 'https://a?q=1', '<all_urls>']) {
    expect(sitePattern(raw)).toBeUndefined()
  }
})

test.each([64, 66])('streams %i MiB without a declared size and asks at most once', async size => {
  const chunk = new Uint8Array(1024 * 1024)
  let sent = 0
  const body = new ReadableStream({
    pull(controller) {
      if (sent++ < size) controller.enqueue(chunk)
      else controller.close()
    },
  })
  vi.stubGlobal('fetch', async () => new Response(body))
  const choose = vi.fn(async () => 'download' as const)
  const result = await download(link, new AbortController().signal, choose)
  expect(choose).toHaveBeenCalledTimes(size > 64 ? 1 : 0)
  expect(result.action).toBe(size > 64 ? 'download' : 'open')
  expect(result.file.size).toBe(size * chunk.length)
})

test('keeps the same request while the user considers the size prompt', async () => {
  vi.useFakeTimers()
  try {
    const fetch = vi.fn(async () => new Response('sample', {
      headers: { 'Content-Length': String(65 * 1024 * 1024) },
    }))
    vi.stubGlobal('fetch', fetch)
    const choose = vi.fn(async () => {
      await vi.advanceTimersByTimeAsync(60_000)
      return 'open' as const
    })
    const { file, action } = await download(link, new AbortController().signal, choose)
    expect(choose).toHaveBeenCalledOnce()
    expect(fetch).toHaveBeenCalledOnce()
    expect(action).toBe('open')
    expect(await file.text()).toBe('sample')
  } finally {
    vi.useRealTimers()
  }
})
