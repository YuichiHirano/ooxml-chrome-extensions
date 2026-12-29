import { formatOf } from './formats'
import { render } from './render'

const host = document.querySelector('main')!
const input = document.querySelector('input')!
let current: Awaited<ReturnType<typeof render>> | undefined
input.onchange = async () => {
  const file = input.files?.[0]
  if (!file) return
  const format = formatOf(file.name)
  if (!format) return
  input.disabled = true
  current?.dispose()
  host.replaceChildren()
  try {
    current = await render(host, format, await file.arrayBuffer())
    host.dataset.format = format
  } finally {
    input.disabled = false
  }
}
