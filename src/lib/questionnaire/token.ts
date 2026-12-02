import 'server-only'
import { createHash, randomBytes } from 'node:crypto'

// Questionnaire links carry a random token; the database stores only its
// sha256, so a leaked table does not open any questionnaire.

const TOKEN_BYTES = 32

export function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

/** 32 bytes in base64url = 43 characters. */
export function isTokenShape(token: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(token)
}
