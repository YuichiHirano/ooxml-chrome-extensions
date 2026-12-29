export const formats = ['docx', 'xlsx', 'pptx'] as const
export type Format = typeof formats[number]

export function formatOf(name: string) {
  return formats.find(format => name.toLowerCase().endsWith('.' + format))
}

export function inputError(name: string, size: number) {
  if (!formatOf(name)) return 'Choose a DOCX, XLSX or PPTX file.'
  if (!size) return 'This file is empty.'
}
