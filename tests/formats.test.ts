import { expect, test } from 'vitest'
import { formatOf, inputError, maxBytes } from '../src/formats'

test('only direct supported extensions match', () => {
  expect(formatOf('Report.DOCX')).toBe('docx')
  expect(formatOf('Report.xlsx.exe')).toBeUndefined()
  expect(formatOf('Report.pptm')).toBeUndefined()
})

test('rejects empty, oversized and unsupported files before reading', () => {
  expect(inputError('demo.xlsx', maxBytes)).toBeUndefined()
  expect(inputError('demo.pptx', maxBytes + 1)).toBeTruthy()
  expect(inputError('demo.docx', 0)).toBeTruthy()
  expect(inputError('demo.txt', 10)).toBeTruthy()
})
