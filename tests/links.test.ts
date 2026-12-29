import { sitePattern } from '../src/sites'
import { afterEach, expect, test, vi } from 'vitest'
import { documentLink, download } from '../src/links'
import { maxBytes } from '../src/formats'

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
  const file = await download(link, new AbortController().signal)
  expect(file.name).toBe(link.name)
  expect(await file.text()).toBe('sample')
  expect(fetch).toHaveBeenCalledWith(link.url, expect.objectContaining({
    credentials: 'omit', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer',
  }))
})

test('rejects failed responses, declared or streamed excess data', async () => {
  const chunk = new Uint8Array(1024 * 1024)
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 403 }))
    .mockResolvedValueOnce(new Response('x', { headers: { 'Content-Length': String(maxBytes + 1) } }))
    .mockResolvedValueOnce(new Response(new ReadableStream({ pull(c) { c.enqueue(chunk) } })))
  vi.stubGlobal('fetch', fetch)
  for (const error of ['Download failed', 'Too large', 'Too large']) {
    await expect(download(link, new AbortController().signal)).rejects.toThrow(error)
  }
})


test('automatic opening can only be enabled for an exact HTTPS host', () => {
  expect(sitePattern('https://Files.Example/')).toBe('https://files.example/*')
  for (const raw of ['https://*/', 'https://*.example', 'http://files.example',
    'https://a:8080', 'https://a/b', 'https://alice@a', 'https://a?q=1', '<all_urls>']) {
    expect(sitePattern(raw)).toBeUndefined()
  }
})
