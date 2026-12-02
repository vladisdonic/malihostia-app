// Minimal robots.txt support (brief §14: respect robots.txt). Groups for our
// user agent win over "*"; the longest matching Allow/Disallow rule decides.

interface Rule {
  allow: boolean
  path: string
}

export interface Robots {
  isAllowed(pathWithQuery: string): boolean
}

function toRegex(path: string): RegExp {
  const escaped = path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp(`^${escaped.endsWith('\\$') ? escaped.slice(0, -2) + '$' : escaped}`)
}

export function parseRobots(text: string, agent = 'malihostiabot'): Robots {
  const groups: { agents: string[]; rules: Rule[] }[] = []
  let current: { agents: string[]; rules: Rule[] } | null = null
  let lastWasAgent = false
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim()
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
    if (!m) continue
    const field = m[1].toLowerCase()
    const value = m[2].trim()
    if (field === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] }
        groups.push(current)
      }
      current.agents.push(value.toLowerCase())
      lastWasAgent = true
      continue
    }
    lastWasAgent = false
    if (!current) continue
    if (field === 'allow' || field === 'disallow') {
      if (field === 'disallow' && value === '') continue
      current.rules.push({ allow: field === 'allow', path: value })
    }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.includes(a)))
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes('*'))).flatMap((g) => g.rules)
  return {
    isAllowed(pathWithQuery: string) {
      let best: Rule | null = null
      for (const r of rules) {
        if (!toRegex(r.path).test(pathWithQuery)) continue
        if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r
      }
      return best ? best.allow : true
    },
  }
}

export const ALLOW_ALL: Robots = { isAllowed: () => true }
