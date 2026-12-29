import { documentLink } from './links'

const viewer = chrome.runtime.getURL('viewer.html')
const menu = 'open-ooxml'
chrome.action.onClicked.addListener(() => {
  void chrome.tabs.create({ url: viewer })
})
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: menu, title: 'Open in OOXML Viewer', contexts: ['link'],
    targetUrlPatterns: ['https://*/*'],
  })
})

// Keep URLs (including signed query parameters) out of history and storage.
const pending = new Map<string, string>()
async function openLink(raw: string) {
  const ticket = crypto.randomUUID()
  pending.set(ticket, raw)
  setTimeout(() => pending.delete(ticket), 30_000)
  await chrome.tabs.create({ url: viewer + '#' + ticket })
}
chrome.contextMenus.onClicked.addListener(info => {
  if (info.menuItemId === menu && info.linkUrl) void openLink(info.linkUrl)
})

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.frameId !== 0) return
  if (message?.type === 'claim' && typeof message.ticket === 'string' &&
      sender.url === viewer + '#' + message.ticket) {
    const raw = pending.get(message.ticket)
    pending.delete(message.ticket)
    reply(documentLink(raw)?.url.href ?? null)
  }
})
