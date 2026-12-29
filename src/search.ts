import type { Session } from './render'

export function search(active: () => Session | undefined) {
  const form = document.querySelector<HTMLFormElement>('#search')!
  const input = form.querySelector('input')!
  const counter = form.querySelector('span')!
  let revision = 0
  let count = 0
  let pending = false

  function clear() {
    revision++
    active()?.view.clearFind()
    pending = false
    counter.textContent = ''
    count = 0
  }
  function show() {
    form.hidden = false
    input.select()
    input.focus()
  }
  function hide() {
    clear()
    input.value = ''
    form.hidden = true
  }

  async function step(reverse: boolean) {
    const view = active()?.view
    if (!view || pending || !input.value) return
    const id = revision
    pending = true
    try {
      if (!count) {
        counter.textContent = 'Searching…'
        const matches = await view.findText(input.value)
        if (id !== revision) return
        count = matches.length
      }
      const match = reverse ? await view.findPrev() : await view.findNext()
      if (id !== revision) return
      counter.textContent = match ? (match.matchIndex + 1) + ' / ' + count : 'No matches'
    } catch {
      if (id === revision) counter.textContent = 'Search failed'
    } finally {
      if (id === revision) pending = false
    }
  }

  document.querySelector<HTMLButtonElement>('#find')!.onclick = show
  form.onsubmit = event => { event.preventDefault(); void step(false) }
  form.querySelector<HTMLButtonElement>('#back')!.onclick = () => void step(true)
  form.querySelector<HTMLButtonElement>('#close')!.onclick = hide
  input.oninput = clear
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault()
      void step(event.shiftKey)
    }
  }
  return { show, hide, visible: () => !form.hidden }
}
