/**
 * `%q%` for a PostgREST `ilike` filter: escapes the LIKE wildcards and drops
 * the filter syntax characters, so it is also safe inside `.or(...)`.
 */
export function ilikePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`).replace(/[,()"]/g, ' ')}%`
}
