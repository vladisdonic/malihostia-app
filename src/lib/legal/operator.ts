// Who runs Malí hostia. Legal pages, the contact page and e-mail footers
// read these values; `null` means "not filled in yet" and is reported by
// `npm run launch:check`. Never guess them – they come from the operator.

export interface Operator {
  /** Obchodné meno (sole trader or company) */
  name: string | null
  /** Sídlo */
  address: string | null
  /** IČO */
  companyId: string | null
  /** DIČ (IČ DPH once VAT-registered) */
  taxId: string | null
  /** Zápis v obchodnom / živnostenskom registri */
  register: string | null
  /** Public contact e-mail (support, complaints, data protection requests). */
  email: string
}

export const OPERATOR: Operator = {
  name: null,
  address: null,
  companyId: null,
  taxId: null,
  register: null,
  email: 'redakcia@malihostia.sk',
}

/** Set to true once a lawyer has reviewed the terms and the privacy policy. */
export const LEGAL_REVIEWED = false

export function missingOperatorFields(o: Operator = OPERATOR): (keyof Operator)[] {
  return (['name', 'address', 'companyId', 'register'] as const).filter((k) => !o[k])
}
