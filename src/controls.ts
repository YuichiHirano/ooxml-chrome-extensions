import { thumbnails } from './thumbnails'
import { search } from './search'
import type { Format } from './formats'
import type { Session } from './render'

export function controls(active: () => Session | undefined) {
  const nav = document.querySelector('nav')!
  const page = document.querySelector<HTMLInputElement>('#page')!
  const button = (id: string) => nav.querySelector<HTMLButtonElement>('#' + id)!

  const rail = thumbnails(active)
  const find = search(active)

  function refresh() {
    const session = active()
    if (!session) return
    button('scale').textContent = Math.round(session.view.getScale() * 100) + '%'
    if (!session.count) return
    const index = session.position()
    const count = session.count()
    rail.refresh()
    page.max = String(count)
    if (document.activeElement !== page) page.value = String(index + 1)
    nav.querySelector('#total')!.textContent = '/ ' + count
    button('prev').disabled = index <= 0
    button('next').disabled = index >= count - 1
  }

  function move(delta: number) {
    const session = active()
    if (!session?.go) return
    const next = session.position() + delta
    if (next >= 0 && next < session.count()) session.go(next)
  }
  page.onchange = () => {
    const session = active()
    if (session?.go && page.value && page.validity.valid) session.go(page.valueAsNumber - 1)
    page.blur()
    refresh()
  }
  page.onkeydown = event => {
    if (event.key === 'Enter') page.blur()
  }
  button('prev').onclick = () => move(-1)
  button('next').onclick = () => move(1)
  button('minus').onclick = () => active()?.view.zoomOut()
  button('plus').onclick = () => active()?.view.zoomIn()
  button('scale').onclick = () => active()?.view.setScale(1)
  button('width').onclick = () => active()?.view.fitWidth()
  button('fit').onclick = () => active()?.view.fitPage()
  button('fullscreen').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  document.addEventListener('keydown', event => {
    if (!active() || event.isComposing || event.altKey) return
    if (event.key === 'Escape' && find.visible()) {
      find.hide()
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      find.show()
    } else if (event.target instanceof HTMLInputElement || event.ctrlKey || event.metaKey) {
      return
    } else if (event.key === '+' || event.key === '=') button('plus').click()
    else if (event.key === '-') button('minus').click()
    else if (event.key === '0') button('scale').click()
    else if (active()?.go && event.key === 'PageDown') move(1)
    else if (active()?.go && event.key === 'PageUp') move(-1)
    else return
    event.preventDefault()
  })

  return {
    refresh,
    show(format: Format) {
      nav.hidden = false
      button('thumbs').hidden = format === 'xlsx'
      nav.querySelector<HTMLElement>('#pages')!.hidden = format === 'xlsx'
    },
    hide() {
      rail.hide()
      find.hide()
      nav.hidden = true
    },
  }
}
