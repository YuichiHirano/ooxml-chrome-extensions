import type { Session } from './render'

export function thumbnails(active: () => Session | undefined) {
  const toggle = document.querySelector<HTMLButtonElement>('#thumbs')!
  const rail = document.querySelector('aside')!
  const list = rail.querySelector('div')!
  const row = 164
  const items = new Map<number, HTMLButtonElement>()

  function refresh() {
    const session = active()
    if (rail.hidden || !session?.thumbnail) return
    const count = session.count()
    const first = Math.max(0, Math.floor(rail.scrollTop / row) - 1)
    const end = Math.min(count, first + Math.ceil(rail.clientHeight / row) + 3)
    list.style.height = count * row + 'px'
    for (const [index, item] of items) {
      if (index < first || index >= end) {
        item.remove()
        items.delete(index)
      }
    }
    for (let index = first; index < end; index++) {
      if (!items.has(index)) {
        const item = document.createElement('button')
        item.textContent = String(index + 1)
        item.style.top = row * index + 'px'
        item.onclick = () => session.go(index)
        list.append(item)
        items.set(index, item)
        void session.thumbnail(index).then(bitmap => {
          if (!item.isConnected) return bitmap.close()
          const canvas = document.createElement('canvas')
          canvas.width = bitmap.width
          canvas.height = bitmap.height
          canvas.getContext('bitmaprenderer')!.transferFromImageBitmap(bitmap)
          item.prepend(canvas)
        }).catch(() => { item.title = 'Preview unavailable' })
      }
      items.get(index)!.setAttribute('aria-current', String(session.position() === index))
    }
  }

  function hide() {
    toggle.setAttribute('aria-pressed', 'false')
    rail.hidden = true
    list.replaceChildren()
    items.clear()
  }
  toggle.onclick = () => {
    const session = active()
    if (!rail.hidden || !session?.thumbnail) return hide()
    rail.hidden = false
    toggle.setAttribute('aria-pressed', 'true')
    list.style.height = session.count() * row + 'px'
    rail.scrollTop = session.position() * row
    refresh()
  }
  rail.onscroll = refresh
  new ResizeObserver(refresh).observe(rail)
  return { hide, refresh }
}
