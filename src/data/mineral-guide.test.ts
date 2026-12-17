import { describe, expect, it } from 'vitest'
import { MINERAL_GUIDE } from './mineral-guide'
import { MINERAL_PHOTOS } from './mineral-photos'
import { colorTags, lusterTags } from '../lib/identify'

const each = MINERAL_GUIDE.map((e) => [e.id, e] as const)
/** Free licenses that allow reuse with credit */
const FREE_LICENSE = /^(CC0|Public domain|CC BY(-SA)? [1-4]\.[05]( [a-z]{2})?)$/

describe('field guide', () => {
  it('has unique ids', () => {
    const ids = MINERAL_GUIDE.map((e) => e.id)
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
  })

  it('never uses one name for two cards', () => {
    const owner = new Map<string, string>()
    const clashes: string[] = []
    for (const e of MINERAL_GUIDE) {
      for (const name of [e.name, ...(e.aliases ?? [])].map((n) => n.trim().toLowerCase())) {
        const other = owner.get(name)
        if (other && other !== e.id) clashes.push(`"${name}": ${other} and ${e.id}`)
        owner.set(name, e.id)
      }
    }
    expect(clashes).toEqual([])
  })

  it('has no photos for cards that no longer exist', () => {
    const ids = new Set(MINERAL_GUIDE.map((e) => e.id))
    expect(Object.keys(MINERAL_PHOTOS).filter((id) => !ids.has(id))).toEqual([])
  })

  it.each(each)('%s has a credited, freely licensed photo', (id) => {
    const photo = MINERAL_PHOTOS[id]
    expect(photo, 'photo').toBeDefined()
    expect(photo.path).toMatch(/^[0-9a-f]\/[0-9a-f]{2}\/[^/]+$/)
    expect(photo.w).toBeGreaterThan(0)
    expect(photo.h).toBeGreaterThan(0)
    expect(photo.credit.trim(), 'credit').not.toBe('')
    expect(photo.license).toMatch(FREE_LICENSE)
  })

  it.each(each)('%s has sensible facts', (_, e) => {
    expect(e.about.trim()).not.toBe('')
    expect(e.spot.trim()).not.toBe('')
    if (e.hardness) {
      const [min, max] = e.hardness
      expect(min).toBeGreaterThanOrEqual(1)
      expect(max).toBeLessThanOrEqual(10)
      expect(min).toBeLessThanOrEqual(max)
    }
  })

  it.each(each)('%s can be found with "What did I find?"', (_, e) => {
    expect(colorTags(e).size, `no color matches "${e.colors}"`).toBeGreaterThan(0)
    const luster = lusterTags(e)
    if (luster) expect(luster.size, `no shine matches "${e.luster}"`).toBeGreaterThan(0)
  })
})
