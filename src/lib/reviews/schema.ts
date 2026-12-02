import * as z from 'zod'
import { CATEGORY_KEYS } from '@/lib/domain/types'

// What a parent submits. Stays and answers are validated on the server; the
// overall rating is the rounded mean of the category ratings.

export const ANSWERS = ['yes', 'no', 'unknown'] as const
export type Answer = (typeof ANSWERS)[number]

/** Months a stay may be reviewed for: the last 18, not the future. */
export function reviewableMonths(today: string, count = 18): string[] {
  const [y, m] = today.split('-').map(Number)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    return d.toISOString().slice(0, 7)
  })
}

export function reviewSubmissionSchema(today: string, askedKeys: ReadonlySet<string>) {
  const months = new Set(reviewableMonths(today))
  return z
    .object({
      hotelSlug: z.string().regex(/^[a-z0-9-]{1,120}$/),
      stayMonth: z.string().refine((m) => months.has(m), 'stay month out of range'),
      kidsAges: z.array(z.number().int().min(0).max(17)).max(6),
      answers: z.record(z.string(), z.enum(ANSWERS)).refine((a) => Object.keys(a).every((k) => askedKeys.has(k)), 'unknown question'),
      categoryRatings: z.partialRecord(z.enum(CATEGORY_KEYS), z.number().int().min(1).max(5)),
      liked: z.string().trim().max(2000),
      notFor: z.string().trim().max(1000),
      publishName: z.boolean(),
      photos: z.array(z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/)).max(6),
    })
    .refine((v) => Object.keys(v.categoryRatings).length > 0, { message: 'at least one rating', path: ['categoryRatings'] })
}

export type ReviewSubmission = z.infer<ReturnType<typeof reviewSubmissionSchema>>

export function overallRating(ratings: Partial<Record<string, number>>): number {
  const values = Object.values(ratings).filter((v): v is number => typeof v === 'number')
  return values.length ? Math.min(5, Math.max(1, Math.round(values.reduce((a, b) => a + b, 0) / values.length))) : 3
}

/** Review text shown publicly: what they liked, then who it is not for. */
export function reviewText(liked: string, notFor: string): string | null {
  const parts = [liked.trim(), notFor.trim() ? `Pre koho nie je: ${notFor.trim()}` : ''].filter(Boolean)
  return parts.length ? parts.join('\n\n') : null
}
