// Standalone classic content script. Do not import modules into this entry.
function handleDocumentClick(event: MouseEvent) {
  if (!event.isTrusted || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      !chrome.runtime?.id) return
  const anchor = event.composedPath().find(node => node instanceof HTMLAnchorElement)
  if (!anchor || anchor.hasAttribute('download') ||
      (anchor.target && anchor.target !== '_self') || !URL.canParse(anchor.href)) return
  const url = new URL(anchor.href)
  if (url.origin !== location.origin || url.protocol !== 'https:' ||
      url.username || url.password || !/\.(docx|xlsx|pptx)$/i.test(url.pathname)) return
  event.preventDefault()
  // A stale registration or unavailable worker must not swallow the navigation.
  void chrome.runtime.sendMessage({ type: 'open', url: url.href })
    .catch(() => false)
    .then(opened => { if (!opened) location.assign(url.href) })
}

window.addEventListener('click', handleDocumentClick)
chrome.runtime.onMessage.addListener((message, sender) => {
  if (sender.id === chrome.runtime.id && !sender.tab && message?.type === 'disable') {
    window.removeEventListener('click', handleDocumentClick)
  }
})
