import { describe, expect, it } from 'vitest'
import { ATTRIBUTES } from '../../../scripts/seed/attributes'
import { answerField, detailField, parseQuestionnaireAnswers, questionnaireAttributes } from './questionnaire'
import { computeHotelScores } from './scoring'
import type { AttributeDefinition, BandWeights } from './types'

const w = (b0: number, b1: number, b2: number, b3: number): BandWeights => ({ '0-2': b0, '3-6': b1, '7-12': b2, '13+': b3 })

function attr(partial: Partial<AttributeDefinition> & Pick<AttributeDefinition, 'key' | 'categoryKey'>): AttributeDefinition {
  return { label: partial.key, valueType: 'bool', normalizer: { type: 'bool' }, weights: w(1, 1, 1, 1), isPremium: false, isFilterable: false, isFreeFilter: false, ...partial }
}

const MINI: AttributeDefinition[] = [
  attr({ key: 'crib', categoryKey: 'room', weights: w(4, 1, 0, 0) }),
  attr({ key: 'family_room', categoryKey: 'room', weights: w(2, 2, 2, 2) }),
  attr({ key: 'pool', categoryKey: 'water', weights: w(1, 2, 3, 3) }),
  attr({ key: 'pool_fenced', categoryKey: 'water', weights: w(4, 2, 0, 0), appliesWhen: { attribute: 'pool', equals: true } }),
  attr({ key: 'kids_menu', categoryKey: 'food' }),
  attr({ key: 'board', categoryKey: 'food', valueType: 'enum', normalizer: { type: 'map', map: { hp: 1, bb: 0.5 } }, enumOptions: [{ value: 'hp', label: 'Polpenzia' }, { value: 'bb', label: 'Raňajky' }] }),
  attr({ key: 'pool_temp', categoryKey: 'water', valueType: 'number', normalizer: { type: 'piecewise', points: [[26, 0], [32, 1]] } }),
  attr({ key: 'notes', categoryKey: 'room', valueType: 'text', normalizer: { type: 'none' }, weights: w(0, 0, 0, 0) }),
  attr({ key: 'night_quiet', categoryKey: 'room', valueType: 'text', normalizer: { type: 'map', map: {} } }),
  attr({ key: 'unweighted', categoryKey: 'room', weights: w(0, 0, 0, 0) }),
]

describe('questionnaireAttributes', () => {
  it('asks for unknown, applicable, scored parameters only', () => {
    const keys = questionnaireAttributes(MINI, { family_room: true, pool: false }, new Set(['kids_menu'])).map((a) => a.key)
    expect(keys).not.toContain('family_room') // known
    expect(keys).not.toContain('pool_fenced') // no pool
    expect(keys).not.toContain('kids_menu') // waiting for an editor
    expect(keys).not.toContain('notes') // informational
    expect(keys).not.toContain('night_quiet') // free text is not asked
    expect(keys).not.toContain('unweighted')
    expect(keys.sort()).toEqual(['board', 'crib', 'pool_temp'])
  })

  it('keeps a dependent question while its parent is unknown', () => {
    expect(questionnaireAttributes(MINI, {}, new Set()).map((a) => a.key)).toContain('pool_fenced')
  })

  it('puts the questions that add most coverage first', () => {
    const asked = questionnaireAttributes(ATTRIBUTES, {}, new Set())
    expect(asked.length).toBeGreaterThan(40)
    // Answering the first question raises coverage more than answering the last one.
    const coverage = (key: string) => {
      const a = asked.find((x) => x.key === key)!
      const value = a.valueType === 'bool' ? true : a.valueType === 'number' ? 1 : a.enumOptions![0].value
      const bands = computeHotelScores(ATTRIBUTES, { [key]: value }).bands
      return Object.values(bands).reduce((s, b) => s + b.coverage, 0)
    }
    expect(coverage(asked[0].key)).toBeGreaterThan(coverage(asked[asked.length - 1].key))
  })

  it('ranks ties by key', () => {
    const twins = [attr({ key: 'b', categoryKey: 'room' }), attr({ key: 'a', categoryKey: 'room' })]
    expect(questionnaireAttributes(twins, {}, new Set()).map((a) => a.key)).toEqual(['a', 'b'])
  })
})

describe('parseQuestionnaireAnswers', () => {
  const attrs = MINI.filter((a) => ['crib', 'family_room', 'board', 'pool_temp', 'night_quiet'].includes(a.key))

  it('reads typed answers and skips "Neviem"', () => {
    const { answers, invalid } = parseQuestionnaireAnswers(attrs, {
      [answerField('crib')]: 'true',
      [detailField('crib')]: '  na požiadanie ',
      [answerField('family_room')]: 'false',
      [answerField('board')]: 'hp',
      [answerField('pool_temp')]: '29,5',
      [detailField('pool_temp')]: 'note without effect?',
    })
    expect(invalid).toEqual([])
    expect(answers).toEqual([
      { key: 'crib', value: true, detail: 'na požiadanie' },
      { key: 'family_room', value: false, detail: null },
      { key: 'board', value: 'hp', detail: null },
      { key: 'pool_temp', value: 29.5, detail: 'note without effect?' },
    ])
  })

  it('drops a note without an answer', () => {
    expect(parseQuestionnaireAnswers(attrs, { [detailField('crib')]: 'neviem presne' })).toEqual({ answers: [], invalid: [] })
  })

  it('flags values that do not fit the parameter', () => {
    const { answers, invalid } = parseQuestionnaireAnswers(attrs, {
      [answerField('crib')]: 'áno',
      [answerField('board')]: 'all_inclusive',
      [answerField('pool_temp')]: '-1',
      [answerField('family_room')]: 'true',
      [detailField('family_room')]: 'x'.repeat(301),
      [answerField('night_quiet')]: 'tichá',
    })
    expect(answers).toEqual([])
    expect(invalid).toEqual(['crib', 'family_room', 'board', 'pool_temp', 'night_quiet'])
    expect(parseQuestionnaireAnswers(attrs, { [answerField('pool_temp')]: '100001' }).invalid).toEqual(['pool_temp'])
    expect(parseQuestionnaireAnswers(attrs, { [answerField('pool_temp')]: 'abc' }).invalid).toEqual(['pool_temp'])
  })
})
