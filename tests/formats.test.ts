import { expect, test } from 'vitest'
import { formatOf } from '../src/formats'

test('only direct supported extensions match', () => {
  expect(formatOf('Report.DOCX')).toBe('docx')
  expect(formatOf('Report.xlsx.exe')).toBeUndefined()
  expect(formatOf('Report.pptm')).toBeUndefined()
})
