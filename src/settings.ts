import { disableSite, registrationId, sitePattern } from './sites'

const dialog = document.querySelector<HTMLDialogElement>('#settings')!
const form = dialog.querySelector('form')!
const site = form.querySelector('input')!
const feedback = dialog.querySelector<HTMLElement>('#feedback')!
const list = dialog.querySelector('ul')!

async function refresh() {
  const scripts = await chrome.scripting.getRegisteredContentScripts()
  list.replaceChildren()
  for (const script of scripts) {
    const pattern = script.matches?.[0]
    if (!pattern || script.id !== registrationId(pattern)) continue
    const row = document.createElement('li')
    row.textContent = new URL(pattern).hostname
    const off = document.createElement('button')
    off.textContent = 'Turn off'
    off.onclick = async () => {
      try {
        await disableSite(pattern)
        feedback.textContent = 'Automatic opening is off. Manage host access in Chrome extension settings.'
      } catch {
        feedback.textContent = 'Check the site list and reload open tabs.'
      }
      await refresh()
    }
    row.append(off)
    list.append(row)
  }
}

document.querySelector<HTMLButtonElement>('#sites')!.onclick = () => {
  feedback.textContent = ''
  site.value = ''
  dialog.showModal()
  void refresh()
}
dialog.querySelector<HTMLButtonElement>('#done')!.onclick = () => dialog.close()

form.onsubmit = async event => {
  event.preventDefault()
  const pattern = sitePattern(site.value)
  if (!pattern) {
    feedback.textContent = 'Enter an HTTPS origin without a path, port or wildcard.'
    return
  }
  const submit = form.querySelector('button')!
  submit.disabled = true
  try {
    if (!await chrome.permissions.request({ origins: [pattern] })) {
      feedback.textContent = 'Access denied. Automatic opening was not enabled.'
      return
    }
    const id = registrationId(pattern)
    const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [id] })
    if (!registered.length) {
      await chrome.scripting.registerContentScripts([{
        id, matches: [pattern], js: ['intercept.js'], runAt: 'document_start',
        allFrames: false, persistAcrossSessions: true,
      }])
    }
    site.value = ''
    feedback.textContent = 'Enabled. Reload existing tabs on this site.'
    await refresh()
  } catch {
    feedback.textContent = 'Could not enable this site. Check Chrome site access.'
  } finally {
    submit.disabled = false
  }
}
