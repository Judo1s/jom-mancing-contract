import { describe, expect, it } from 'vitest'
import {
  ACHIEVEMENT_COUNT,
  ACHIEVEMENT_KEYS,
  ACHIEVEMENT_TARGETS,
  achievementLevel,
  CreateCatchRequest,
  UpdateFeaturedAchievementsRequest,
} from '../src'

describe('achievements', () => {
  it('has 15 badges, each with one or three rising targets', () => {
    expect(ACHIEVEMENT_COUNT).toBe(15)
    for (const key of ACHIEVEMENT_KEYS) {
      const targets = ACHIEVEMENT_TARGETS[key]
      expect([1, 3]).toContain(targets.length)
      expect([...targets].sort((a, b) => a - b)).toEqual(targets)
    }
  })

  it('turns a count into a level at the exact targets', () => {
    expect([0, 14, 15, 49, 50, 99, 100, 500].map((n) => achievementLevel('COMMUNITY', n))).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
    expect([0, 1, 9].map((n) => achievementLevel('FIRST_CATCH', n))).toEqual([0, 1, 1])
  })

  it('takes up to three different badges to show off', () => {
    const ok = (keys: string[]) => UpdateFeaturedAchievementsRequest.safeParse({ keys }).success
    expect(ok([])).toBe(true)
    expect(ok(['VIDEO', 'BAIT', 'LOYAL'])).toBe(true)
    expect(ok(['VIDEO', 'BAIT', 'LOYAL', 'SETUP'])).toBe(false)
    expect(ok(['VIDEO', 'VIDEO'])).toBe(false)
    expect(ok(['NOPE'])).toBe(false)
  })

  it('keeps noFish optional, so older app builds can still post', () => {
    expect(CreateCatchRequest.parse({ caughtAt: 'x' }).noFish).toBeUndefined()
  })
})
