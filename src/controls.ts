import type { Format } from './formats'
import type { Session } from './render'

export function controls(active: () => Session | undefined) {
  const nav = document.querySelector('nav')!
  const page = document.querySelector<HTMLInputElement>('#page')!
  const button = (id: string) => nav.querySelector<HTMLButtonElement>('#' + id)!

  function refresh() {
    const session = active()
    if (!session) return
    button('scale').textContent = Math.round(session.view.getScale() * 100) + '%'
    if (!session.count) return
    const index = session.position()
    const count = session.count()
    page.max = String(count)
    if (document.activeElement !== page) page.value = String(index + 1)
    nav.querySelector('#total')!.textContent = '/ ' + count
    button('prev').disabled = index <= 0
    button('next').disabled = index >= count - 1
  }

  function move(delta: number) {
    const session = active()
    if (session?.go) session.go(session.position() + delta)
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
  return {
    refresh,
    show(format: Format) {
      nav.hidden = false
      nav.querySelector<HTMLElement>('#pages')!.hidden = format === 'xlsx'
    },
    hide() { nav.hidden = true },
  }
}
