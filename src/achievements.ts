import { z } from 'zod'

// Achievements ("Lencana Kaki Pancing"). The server decides who has earned what and stores
// it; the names, artwork and copy live in the app. Counting rules: Jom-Mancing-Server
// src/lib/achievements.ts.

export const AchievementKey = z.enum([
  'FIRST_CATCH', // Pecah Telur!
  'COMMUNITY', // Hidup Komuniti!
  'SPECIES', // Ikan Apa Tak Kenal!
  'PIONEER', // Aku Jumpa Dulu!
  'STATES', // Jauh Pun Sanggup!
  'WATERS', // Air Apa Pun Jadi!
  'REVIEWS', // Cakap Terus Terang!
  'INVASIVE', // Selamatkan Sungai Kita!
  'MONTHS', // Tak Serik-Serik!
  'NO_FISH', // Rezeki Esok Ada (secret)
  'BAIT', // Chef Umpan!
  'VIDEO', // Ada Bukti!
  'COMPLETE', // Rajin Betul Catat!
  'SETUP', // Joran Ajaib!
  'LOYAL', // Pemancing Setia
])
export type AchievementKey = z.infer<typeof AchievementKey>

// The count each level needs, lowest first. Three numbers are bronze, silver and gold; a
// single number is a badge with no levels. The order is the order the app shows them in.
export const ACHIEVEMENT_TARGETS: Record<AchievementKey, readonly number[]> = {
  FIRST_CATCH: [1],
  COMMUNITY: [15, 50, 100],
  SPECIES: [5, 15, 30],
  PIONEER: [1, 5, 15],
  STATES: [3, 7, 13],
  WATERS: [3, 4, 5],
  REVIEWS: [3, 10, 25],
  INVASIVE: [1, 10, 25],
  MONTHS: [3, 6, 12],
  NO_FISH: [1],
  BAIT: [3, 10, 20],
  VIDEO: [1, 10, 25],
  COMPLETE: [5, 25, 75],
  SETUP: [3, 8, 15],
  LOYAL: [5, 15, 40],
}

export const ACHIEVEMENT_KEYS = AchievementKey.options
export const ACHIEVEMENT_COUNT = ACHIEVEMENT_KEYS.length

// Hidden until earned: the app shows a "?" and never says how to get it.
export const SECRET_ACHIEVEMENTS: readonly AchievementKey[] = ['NO_FISH']

// How many badges an angler can show off on their profile.
export const MAX_FEATURED_ACHIEVEMENTS = 3

/** The level a count reaches: 0 is not earned yet, 3 is gold (or 1 for a badge with no levels). */
export function achievementLevel(key: AchievementKey, count: number): number {
  return ACHIEVEMENT_TARGETS[key].filter((target) => count >= target).length
}

export const EarnedAchievement = z.object({
  key: AchievementKey,
  level: z.number().int().min(1).max(3),
  earnedAt: z.string(), // ISO datetime, when this level was reached
})
export type EarnedAchievement = z.infer<typeof EarnedAchievement>

// GET /api/users/[id]/achievements: anyone's badges, for a profile. `featured` is what the
// profile shows: the angler's own choice in their order, or their best ones until they choose.
export const UserAchievementsResponse = z.object({
  earned: z.array(EarnedAchievement),
  featured: z.array(AchievementKey).max(MAX_FEATURED_ACHIEVEMENTS),
})
export type UserAchievementsResponse = z.infer<typeof UserAchievementsResponse>

// POST /api/achievements/check: counts the caller's progress, stores anything newly
// reached and says what that was, so the app can celebrate it. Safe to call again: a level
// is only ever `unlocked` once. `progress` leaves out a secret badge that is not earned.
export const CheckAchievementsResponse = UserAchievementsResponse.extend({
  unlocked: z.array(EarnedAchievement),
  progress: z.array(z.object({ key: AchievementKey, count: z.number().int().min(0) })),
  // False while `featured` is the automatic pick rather than the angler's own choice.
  featuredChosen: z.boolean(),
})
export type CheckAchievementsResponse = z.infer<typeof CheckAchievementsResponse>

// PUT /api/achievements/featured. Ordered. Only earned badges; an empty list goes back to
// the automatic pick.
export const UpdateFeaturedAchievementsRequest = z.object({
  keys: z
    .array(AchievementKey)
    .max(MAX_FEATURED_ACHIEVEMENTS)
    .refine((keys) => new Set(keys).size === keys.length, 'Each badge can only be picked once'),
})
export type UpdateFeaturedAchievementsRequest = z.infer<typeof UpdateFeaturedAchievementsRequest>
