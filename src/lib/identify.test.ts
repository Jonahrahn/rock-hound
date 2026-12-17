import { describe, expect, it } from 'vitest'
import { MINERAL_GUIDE } from '../data/mineral-guide'
import { findCandidates, hasAnswers, NO_ANSWERS, type IdentifyAnswers } from './identify'

const ids = (answers: Partial<IdentifyAnswers>, nearby: Set<string> | null = null) =>
  findCandidates(MINERAL_GUIDE, { ...NO_ANSWERS, ...answers }, nearby).map((c) => c.entry.id)

describe('What did I find?', () => {
  it('needs an answer before suggesting anything', () => {
    expect(hasAnswers(NO_ANSWERS)).toBe(false)
    expect(hasAnswers({ ...NO_ANSWERS, color: 'blue' })).toBe(true)
  })

  it('finds brassy metallic minerals', () => {
    const found = ids({ color: 'yellow', luster: 'metallic' })
    expect(found).toEqual(expect.arrayContaining(['pyrite', 'gold', 'chalcopyrite']))
    expect(found).not.toContain('quartz')
    expect(found).not.toContain('citrine')
  })

  it('uses the scratch test to separate look-alikes', () => {
    const hard = ids({ color: 'purple', scratch: 'glass' })
    expect(hard).toContain('amethyst')
    expect(hard).not.toContain('fluorite')
    const soft = ids({ color: 'purple', scratch: 'knife' })
    expect(soft).toContain('fluorite')
    expect(soft).not.toContain('amethyst')
  })

  it('keeps rocks without a hardness as possible, after the sure matches', () => {
    const results = findCandidates(MINERAL_GUIDE, { ...NO_ANSWERS, color: 'gray', scratch: 'glass' }, null)
    const granite = results.findIndex((c) => c.entry.id === 'granite')
    expect(granite).toBeGreaterThan(-1)
    expect(results[granite].sure).toBe(false)
    const firstUnsure = results.findIndex((c) => !c.sure)
    expect(results.slice(firstUnsure).every((c) => !c.sure)).toBe(true)
  })

  it('matches stones that come in any color', () => {
    expect(ids({ color: 'red' })).toContain('agate')
    expect(ids({ color: 'blue' })).toContain('agate')
  })

  it('can limit answers to minerals recorded nearby', () => {
    expect(ids({ color: 'green', nearbyOnly: true }, new Set(['jade', 'quartz']))).toEqual(['jade'])
  })
})
