import 'server-only'
import { parseServerEnv, type ServerEnv } from './env'

let cached: ServerEnv | undefined

// Parsed lazily so a missing optional key never breaks `next build`.
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env)
  return cached
}
