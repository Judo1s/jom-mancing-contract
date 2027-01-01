import { describe, expect, it } from 'vitest'
import { FishdexErrorCode, MAX_AQUARIUM_FISH, PLAN_LIMITS, planLimits, PresignVideoUploadRequest, UpdateAquariumRequest } from '../src'

describe('PLAN_LIMITS', () => {
  it('is the split agreed for launch', () => {
    expect(PLAN_LIMITS.free).toEqual({
      scansPerMonth: 5, chatsPerDay: 5, videoSeconds: 15, videoBytes: 25 * 1024 * 1024,
      savedSpots: 3, privateSpots: 1, aquariumFish: 1, forecastDays: 2, offlineMaps: false,
    })
    expect(PLAN_LIMITS.premium).toEqual({
      scansPerMonth: 100, chatsPerDay: 50, videoSeconds: 180, videoBytes: 80 * 1024 * 1024,
      savedSpots: null, privateSpots: null, aquariumFish: 5, forecastDays: 7, offlineMaps: true,
    })
  })

  it('picks the side by entitlement', () => {
    expect(planLimits(true)).toBe(PLAN_LIMITS.premium)
    expect(planLimits(false)).toBe(PLAN_LIMITS.free)
  })

  it('never promises Premium more than the requests accept', () => {
    const { videoSeconds, videoBytes, aquariumFish } = PLAN_LIMITS.premium
    expect(PresignVideoUploadRequest.safeParse({ contentType: 'video/mp4', sizeBytes: videoBytes, durationMs: videoSeconds * 1000 }).success).toBe(true)
    expect(aquariumFish).toBe(MAX_AQUARIUM_FISH)
    expect(UpdateAquariumRequest.safeParse({ speciesIds: Array.from({ length: aquariumFish }, (_, i) => `s${i}`) }).success).toBe(true)
  })

  it('keeps the old scan codes readable beside the new one', () => {
    for (const code of ['PREMIUM_REQUIRED', 'DAILY_SCAN_LIMIT', 'MONTHLY_SCAN_LIMIT']) expect(FishdexErrorCode.parse(code)).toBe(code)
  })
})
