import { describe, expect, it } from 'vitest'
import { landDataCovers, landKindFor, LAND_KINDS, parseIdentify } from './land-status'

const hit = (agency: string, unit?: string, dept = '') => ({
  attributes: { ADMIN_AGENCY_CODE: agency, ADMIN_DEPT_CODE: dept, ADMIN_UNIT_NAME: unit },
})

describe('land status', () => {
  it('maps BLM agency codes to land kinds', () => {
    expect(landKindFor('DOI', 'BLM')).toBe('blm')
    expect(landKindFor('USDA', 'USFS')).toBe('usfs')
    expect(landKindFor('DOI', 'NPS')).toBe('nps')
    expect(landKindFor('DOI', 'BIA')).toBe('tribal')
    expect(landKindFor('', 'NTVALL')).toBe('tribal')
    expect(landKindFor('', 'ST')).toBe('state')
    expect(landKindFor('', 'PVT')).toBe('private')
    expect(landKindFor('', 'UND')).toBe('private')
    expect(landKindFor('DOD', 'USA')).toBe('military')
    expect(landKindFor('DOE', 'DOE')).toBe('otherFederal')
  })

  it('never says collecting is fine on parks, tribal or military land', () => {
    expect(LAND_KINDS.nps.verdict).toBe('no')
    expect(LAND_KINDS.tribal.verdict).not.toBe('ok')
    expect(LAND_KINDS.military.verdict).toBe('no')
    expect(LAND_KINDS.private.verdict).not.toBe('ok')
  })

  it('treats no result as private or unknown land', () => {
    expect(parseIdentify({ results: [] })).toEqual({ kind: 'private' })
  })

  it('names the unit only when the records agree on one', () => {
    expect(parseIdentify({ results: [hit('USFS', 'Nantahala National Forest')] })).toEqual({
      kind: 'usfs',
      unit: 'Nantahala National Forest',
    })
    expect(
      parseIdentify({ results: [hit('USFS', 'Croatan National Forest'), hit('USFS', 'Nantahala National Forest')] }),
    ).toEqual({ kind: 'usfs' })
    expect(parseIdentify({ results: [hit('BLM', 'Null')] })).toEqual({ kind: 'blm' })
  })

  it('reports service errors instead of guessing', () => {
    expect(() => parseIdentify({ error: { code: 500 } })).toThrow()
  })

  it('covers the US but not Canada or Mexico', () => {
    expect(landDataCovers('UT')).toBe(true)
    expect(landDataCovers('PR')).toBe(true)
    expect(landDataCovers('ON')).toBe(false)
    expect(landDataCovers('MX')).toBe(false)
  })
})
