// Slovak formatting: "129 €", "3. 9. 2026", "12.–15. 7.", plurals.

const NBSP = ' '

/** 129 € · 1,50 € · 1 240 € (space as thousands separator, comma decimals). */
export function formatEur(amount: number): string {
  const whole = Number.isInteger(amount)
  const s = amount.toLocaleString('sk-SK', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })
  return `${s}${NBSP}€`
}

function ymd(date: string): { y: number; m: number; d: number } {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number)
  return { y, m, d }
}

/** Calendar date of a timestamp in Slovakia ("2027-09-26"), for display. */
export function slovakDate(timestamp: string | Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    typeof timestamp === 'string' ? new Date(timestamp) : timestamp,
  )
}

/** "3. 9. 2026" */
export function formatDate(date: string): string {
  const { y, m, d } = ymd(date)
  return `${d}.${NBSP}${m}.${NBSP}${y}`
}

/** "12.–15. 7." or "30. 6.–2. 7." */
export function formatDateRange(from: string, to: string): string {
  const a = ymd(from)
  const b = ymd(to)
  if (a.m === b.m && a.y === b.y) return `${a.d}.–${b.d}.${NBSP}${b.m}.`
  return `${a.d}.${NBSP}${a.m}.–${b.d}.${NBSP}${b.m}.`
}

/** Slovak plural form for 1 / 2–4 / 5+. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one
  if (n >= 2 && n <= 4) return few
  return many
}

export function ageWord(age: number): string {
  return plural(age, 'rok', 'roky', 'rokov')
}

/** "deti 1 a 4", "dieťa 6", "bez detí" */
export function kidsText(ages: readonly number[]): string {
  if (!ages.length) return 'bez detí'
  if (ages.length === 1) return `dieťa ${ages[0]}`
  return `deti ${ages.slice(0, -1).join(', ')} a ${ages[ages.length - 1]}`
}

export function hotelCount(n: number): string {
  return `${n.toLocaleString('sk-SK')} ${plural(n, 'hotel', 'hotely', 'hotelov')}`
}

export function nightsText(n: number): string {
  return `${n} ${plural(n, 'noc', 'noci', 'nocí')}`
}

/** "Tatranská Lomnica · 4★" or "Ždiar · chata" */
export function placeText(city: string, stars: number | null, propertyType: string): string {
  if (stars) return `${city} · ${stars}★`
  const kind: Record<string, string> = { chata: 'chata', penzion: 'penzión', aparthotel: 'aparthotel', rezort: 'rezort', hotel: 'hotel' }
  return `${city} · ${kind[propertyType] ?? propertyType}`
}
