import { expect, test } from 'vitest'
import { formatOf, inputError } from '../src/formats'

test('only direct supported extensions match', () => {
  expect(formatOf('Report.DOCX')).toBe('docx')
  expect(formatOf('Report.xlsx.exe')).toBeUndefined()
  expect(formatOf('Report.pptm')).toBeUndefined()
})

test.each(['docx', 'xlsx', 'pptx'])('accepts local %s files over 64 MiB', format => {
  expect(inputError('demo.' + format, 64 * 1024 * 1024 + 1)).toBeUndefined()
})

test('rejects empty and unsupported files before reading', () => {
  expect(inputError('demo.docx', 0)).toBeTruthy()
  expect(inputError('demo.txt', 10)).toBeTruthy()
})
