'use client'

import { sk } from '@/copy/sk'
import { attributeInputValue } from '@/lib/admin/attribute-input'
import type { AttributeDefinition, AttributeValue } from '@/lib/domain/types'

/** Input matching the attribute type; empty = unknown. */
export function ValueInput({ attr, name, value, label }: { attr: AttributeDefinition; name: string; value: AttributeValue | null | undefined; label: string }) {
  const current = attributeInputValue(value)
  const f = sk.admin.fields
  return (
    <label className="adm-field">
      <span className="adm-label">
        {label}
        {attr.unit ? ` (${attr.unit})` : ''}
      </span>
      {attr.valueType === 'bool' ? (
        <select className="adm-input" name={name} defaultValue={current}>
          <option value="">{f.unknown}</option>
          <option value="true">{f.yes}</option>
          <option value="false">{f.no}</option>
        </select>
      ) : attr.valueType === 'enum' ? (
        <select className="adm-input" name={name} defaultValue={current}>
          <option value="">{f.unknown}</option>
          {(attr.enumOptions ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input className="adm-input" name={name} defaultValue={current} inputMode={attr.valueType === 'number' ? 'decimal' : undefined} maxLength={300} />
      )}
    </label>
  )
}
