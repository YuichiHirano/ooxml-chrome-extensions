import { disableSite, registrationId } from './sites'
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
  if (message?.type === 'open' && sender.tab && sender.url) {
    void openFromSite(sender.url, message.url).then(reply, () => reply(false))
    return true
  }
  if (message?.type === 'claim' && typeof message.ticket === 'string' &&
      sender.url === viewer + '#' + message.ticket) {
    const raw = pending.get(message.ticket)
    pending.delete(message.ticket)
    reply(documentLink(raw)?.url.href ?? null)
  }
})

async function openFromSite(page: string, raw: unknown) {
  const link = documentLink(raw)
  if (!link || new URL(page).origin !== link.url.origin) return false
  const ids = [registrationId(link.pattern)]
  if (!(await chrome.scripting.getRegisteredContentScripts({ ids })).length) return false
  if (!await chrome.permissions.contains({ origins: [link.pattern] })) return false
  await openLink(link.url.href)
  return true
}

chrome.permissions.onRemoved.addListener(async () => {
  for (const script of await chrome.scripting.getRegisteredContentScripts()) {
    const pattern = script.matches?.[0]
    if (pattern && script.id === registrationId(pattern) &&
        !await chrome.permissions.contains({ origins: [pattern] })) {
      await disableSite(pattern)
    }
  }
})
