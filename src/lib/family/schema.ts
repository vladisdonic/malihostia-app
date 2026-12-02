import * as z from 'zod'

/** A child's birth (year + month only, GDPR); never in the future. */
export function familySchema(today: { year: number; month: number }) {
  const child = z
    .object({ birthYear: z.number().int().min(today.year - 18), birthMonth: z.number().int().min(1).max(12) })
    .refine((c) => c.birthYear < today.year || (c.birthYear === today.year && c.birthMonth <= today.month), {
      message: 'future',
    })
  return z.object({
    children: z.array(child).max(8),
    homeCity: z
      .string()
      .trim()
      .max(120)
      .transform((v) => (v === '' ? null : v))
      .nullable(),
  })
}

export type FamilyInput = z.infer<ReturnType<typeof familySchema>>
