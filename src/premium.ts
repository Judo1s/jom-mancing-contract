import { MAX_CATCH_VIDEO_BYTES, MAX_CATCH_VIDEO_SECONDS } from './common'
import { MAX_AQUARIUM_FISH } from './fishdex'

// What a free account gets and what Premium gets, in one place: the server enforces these
// numbers and the app prints them, so the two cannot disagree. Which side an account is on
// is BillingStatusResponse.premiumFeatures (true for everyone while the beta unlock is on).
export type PlanLimits = {
  /** Fishdex AI scans in a calendar month, Malaysia time. */
  scansPerMonth: number
  /** Digital Otai questions in a calendar day, Malaysia time. */
  chatsPerDay: number
  /** Longest catch video, and the biggest file it may be. */
  videoSeconds: number
  videoBytes: number
  /** Null == unlimited. */
  savedSpots: number | null
  privateSpots: number | null
  /** Fish shown in each aquarium tank (the Display tank and every habitat tank). */
  aquariumFish: number
  /** Days of tides, weather and fish activity, counting today. */
  forecastDays: number
  /** Saving parts of the map on the phone. */
  offlineMaps: boolean
}

export const PLAN_LIMITS = {
  free: {
    scansPerMonth: 5,
    chatsPerDay: 5,
    videoSeconds: 15,
    videoBytes: 25 * 1024 * 1024,
    savedSpots: 3,
    privateSpots: 1,
    aquariumFish: 1,
    forecastDays: 2,
    offlineMaps: false,
  },
  premium: {
    scansPerMonth: 100,
    chatsPerDay: 50,
    videoSeconds: MAX_CATCH_VIDEO_SECONDS,
    videoBytes: MAX_CATCH_VIDEO_BYTES,
    savedSpots: null,
    privateSpots: null,
    aquariumFish: MAX_AQUARIUM_FISH,
    forecastDays: 7,
    offlineMaps: true,
  },
} as const satisfies Record<'free' | 'premium', PlanLimits>

export function planLimits(premium: boolean): PlanLimits {
  return premium ? PLAN_LIMITS.premium : PLAN_LIMITS.free
}
