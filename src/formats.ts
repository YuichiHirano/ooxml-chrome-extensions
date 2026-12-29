export const formats = ['docx', 'xlsx', 'pptx'] as const
export type Format = typeof formats[number]

export function formatOf(name: string) {
  return formats.find(format => name.toLowerCase().endsWith('.' + format))
}
