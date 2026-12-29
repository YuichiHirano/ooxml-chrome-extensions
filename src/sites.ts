// An exact hostname only. Never translate user input into a wildcard permission.
export function sitePattern(raw: string) {
  if (!URL.canParse(raw)) return
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.pathname !== '/' || url.search || url.hash || url.hostname.includes('*')) return
  return 'https://' + url.hostname + '/*'
}

export function registrationId(pattern: string) {
  return 'office-' + encodeURIComponent(pattern)
}

export async function disableSite(pattern: string) {
  const id = registrationId(pattern)
  await chrome.scripting.unregisterContentScripts({ ids: [id] })
  // Unregistering stops future injections. Detach existing listeners too.
  const tabs = await chrome.tabs.query({ url: pattern })
  await Promise.all(tabs.map(tab => tab.id === undefined ? undefined :
    chrome.tabs.sendMessage(tab.id, { type: 'disable' }).catch(() => undefined)))
}
