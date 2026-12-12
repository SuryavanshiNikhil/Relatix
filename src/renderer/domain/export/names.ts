export function sanitizeExportBaseName(value: string): string {
  const cleaned = value
    .normalize('NFC')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+/, '')
    .slice(0, 80)
    .replace(/[._]+$/, '')
  return cleaned || 'relatix-export'
}
