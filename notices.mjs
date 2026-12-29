import { mkdirSync, copyFileSync } from 'node:fs'

mkdirSync('dist/licenses/ooxml', { recursive: true })
copyFileSync('LICENSE', 'dist/LICENSE')
for (const file of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  copyFileSync('node_modules/@silurus/ooxml/' + file, 'dist/licenses/ooxml/' + file)
}
