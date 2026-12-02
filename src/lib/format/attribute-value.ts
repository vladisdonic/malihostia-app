import { sk } from '@/copy/sk'
import type { AttributeDefinition, AttributeValue } from '@/lib/domain/types'

const NBSP = ' '

function number(value: number, unit: string | undefined): string {
  if (unit === 'h') {
    const h = Math.floor(value)
    const m = Math.round((value - h) * 60)
    return `${h}.${String(m).padStart(2, '0')}`
  }
  if (unit === 'm' && value >= 1000) {
    return `${(value / 1000).toLocaleString('sk-SK', { maximumFractionDigits: 1 })}${NBSP}km`
  }
  const n = value.toLocaleString('sk-SK')
  return unit ? `${n}${NBSP}${unit}` : n
}

/**
 * Human value of a parameter as written in the prototype:
 * "Áno", "Áno, rolety" → detail replaces a bare "Áno", "32 °C", "Poprad, 18 min autom".
 */
export function formatAttributeValue(
  a: Pick<AttributeDefinition, 'valueType' | 'unit' | 'enumOptions'>,
  value: AttributeValue | null,
  detail: string | null,
): string {
  if (value === null) return sk.values.unknown
  switch (a.valueType) {
    case 'bool':
      if (value === true) return detail ?? sk.values.yes
      return detail ? `${sk.values.no}, ${detail.charAt(0).toLowerCase()}${detail.slice(1)}` : sk.values.no
    case 'number': {
      const n = number(value as number, a.unit)
      return detail ? `${detail}, ${n}` : n
    }
    case 'enum': {
      const label = a.enumOptions?.find((o) => o.value === value)?.label ?? String(value)
      return detail ? `${label}, ${detail}` : label
    }
    case 'text':
      return String(value)
  }
}
