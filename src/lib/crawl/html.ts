import { parse, type HTMLElement } from 'node-html-parser'

// HTML → readable text (what the model reads and what evidence quotes are
// checked against) plus same-site links for choosing subpages.

const DROP = 'script, style, noscript, svg, iframe, template, canvas, form, object, embed, head'
const BLOCK = new Set(['p', 'div', 'section', 'article', 'li', 'tr', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'ul', 'ol', 'dt', 'dd', 'header', 'footer', 'main', 'aside', 'nav', 'td', 'th'])

export interface ParsedPage {
  title: string
  text: string
  links: { href: string; text: string }[]
}

function walk(node: HTMLElement, out: string[]) {
  for (const child of node.childNodes) {
    if (child.nodeType === 3) {
      // `text` decodes every HTML entity (&aacute;, &deg;, …), rawText does not.
      out.push(child.text)
      continue
    }
    if (child.nodeType !== 1) continue
    const el = child as HTMLElement
    const tag = el.rawTagName?.toLowerCase() ?? ''
    const isBlock = BLOCK.has(tag)
    if (isBlock) out.push('\n')
    if (tag === 'td' || tag === 'th') out.push(' | ')
    walk(el, out)
    if (isBlock) out.push('\n')
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
}

export function normalizeWhitespace(s: string): string {
  return s
    .replace(/[   ]/g, ' ')
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/ *\n[ \n]*/g, '\n')
    .trim()
}

export function parseHtml(html: string, baseUrl: string): ParsedPage {
  const root = parse(html, { comment: false, blockTextElements: { script: false, style: false, noscript: false, pre: true } })
  const title = normalizeWhitespace(decodeEntities(root.querySelector('title')?.text ?? ''))
  const links: ParsedPage['links'] = []
  for (const a of root.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href') ?? ''
    if (!href || href.startsWith('#') || /^(mailto|tel|javascript):/i.test(href)) continue
    try {
      const url = new URL(href, baseUrl)
      url.hash = ''
      links.push({ href: url.toString(), text: normalizeWhitespace(decodeEntities(a.text)).slice(0, 120) })
    } catch {
      // ignore malformed links
    }
  }
  for (const el of root.querySelectorAll(DROP)) el.remove()
  const body = root.querySelector('body') ?? root
  const out: string[] = []
  walk(body, out)
  const text = normalizeWhitespace(out.join(''))
    .split('\n')
    .filter((line, i, arr) => line.length > 1 && arr.indexOf(line) === i)
    .join('\n')
  return { title, text, links }
}
