import tokens from '../../../design/design-system/tokens.json'

// E-mail clients ignore CSS variables, so templates take literal colours from
// the design tokens (light theme; most clients force their own dark mode).

type ColorToken = { name: string; value: string | { light: string; dark: string } }

const light = new Map(
  (tokens.color.tokens as ColorToken[]).flatMap((t) => (typeof t.value === 'string' ? [] : [[t.name, t.value.light] as const])),
)

function color(name: string): string {
  const value = light.get(name)
  if (!value) throw new Error(`Unknown colour token ${name}`)
  return value
}

export const emailTheme = {
  canvas: color('canvas'),
  surface: color('surface'),
  line: color('line'),
  ink: color('ink'),
  inkSecondary: color('ink-secondary'),
  smrek: color('smrek'),
  onSmrek: color('on-smrek'),
  vres: color('vres'),
  fontSans: tokens.type.families.sans,
  fontDisplay: tokens.type.families.display,
}
