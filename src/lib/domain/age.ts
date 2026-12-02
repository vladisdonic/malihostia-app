// Children's ages. We store only birth year and month (GDPR), so the birthday
// is assumed to be the 1st of the birth month.

import { AGE_BANDS, type AgeBand } from './types'

export interface Birth {
  birthYear: number
  birthMonth: number
}

/** A calendar date without time zone ("2027-07-12"). */
export type IsoDate = string

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseIsoDate(date: IsoDate): { year: number; month: number; day: number } {
  const m = ISO_DATE.exec(date)
  if (!m) throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`)
  const year = Number(m[1])
  const month = Number(m[2])
  const day = Number(m[3])
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new Error(`Invalid date "${date}"`)
  }
  return { year, month, day }
}

/** Completed years on `date`; null when the child is not born yet. */
export function ageOnDate(birth: Birth, date: IsoDate): number | null {
  const { year, month } = parseIsoDate(date)
  const age = year - birth.birthYear - (month < birth.birthMonth ? 1 : 0)
  return age < 0 ? null : age
}

export function ageBandForAge(age: number): AgeBand {
  if (!Number.isInteger(age) || age < 0) throw new Error(`Invalid age ${age}`)
  if (age <= 2) return '0-2'
  if (age <= 6) return '3-6'
  if (age <= 12) return '7-12'
  return '13+'
}

/** Distinct age bands of the family's children, in canonical order. */
export function familyBands(ages: readonly number[]): AgeBand[] {
  const bands = new Set(ages.map(ageBandForAge))
  return AGE_BANDS.filter((b) => bands.has(b))
}

/** Ages on `date` of already-born children, in input order. */
export function familyAges(children: readonly Birth[], date: IsoDate): number[] {
  return children.map((c) => ageOnDate(c, date)).filter((a): a is number => a !== null)
}
