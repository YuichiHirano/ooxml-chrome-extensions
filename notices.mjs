import { mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

const out = process.argv[2] ?? 'dist'
mkdirSync(join(out, 'licenses/ooxml'), { recursive: true })
copyFileSync('LICENSE', join(out, 'LICENSE'))
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  copyFileSync('node_modules/@silurus/ooxml/' + file, join(out, 'licenses/ooxml', file))
}
