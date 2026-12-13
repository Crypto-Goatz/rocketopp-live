/** HTML-escape a value before it goes into markup (text or a quoted attribute). */
export function escapeHtml(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** A link target we are willing to render: http(s), site-relative, in-page or mailto. */
export function safeHref(href: string): string | null {
  const h = String(href || '').trim()
  if (!/^(https?:\/\/|\/(?!\/)|#|mailto:)[^\s"'<>`]*$/i.test(h)) return null
  return h
}

/** JSON for an inline <script type="application/ld+json"> — `<` can never close the tag. */
export function jsonForScript(v: unknown): string {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
}

const BARE_TAGS = new Set(['p', 'br', 'hr', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'code', 'pre', 'blockquote'])

/**
 * Stored post bodies are markdown with some plain HTML mixed in (p, li, h2,
 * strong, a href...). Keep exactly those tags, with no attributes except a safe
 * href on <a>; every other `<` and `>` is escaped so it shows as text.
 */
export function sanitizeStoredHtml(input: string): string {
  return String(input || '').replace(/<[^<>]*>?|>/g, (tok) => {
    if (tok === '>') return '&gt;'
    const bare = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\s*(\/?)\s*>$/.exec(tok)
    if (bare && BARE_TAGS.has(bare[2].toLowerCase())) {
      return `<${bare[1]}${bare[2].toLowerCase()}${bare[3] ? ' /' : ''}>`
    }
    if (/^<\s*\/\s*a\s*>$/i.test(tok)) return '</a>'
    const a = /^<\s*a\s+href\s*=\s*("([^"]*)"|'([^']*)')\s*>$/i.exec(tok)
    if (a) {
      const href = safeHref(a[2] ?? a[3] ?? '')
      if (href) return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">`
    }
    return escapeHtml(tok)
  })
}
