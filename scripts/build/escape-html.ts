/** Escape user/data-provided text before inserting it into generated HTML. */
export function escapeHtml(value: unknown): string {
  const text = value == null || value === '' ? '—' : String(value)
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
