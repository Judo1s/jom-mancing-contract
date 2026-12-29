import { z } from 'zod'
import { SpeciesDictionaryItem, SpeciesHabitatGroup } from './species'

// Fishdex + Aquarium. A user scans their own published, photographed catch
// (so many a month, see PLAN_LIMITS in premium.ts); the server asks the AI to pick a fish from the dictionary, the user confirms or
// corrects, and the species unlocks (or its count goes up). Only dictionary fish count;
// PROTECTED fish are never collectible. See SpeciesDictionaryItem in species.ts.

// The most any Display tank holds. A free account's tank holds fewer: PLAN_LIMITS.
export const MAX_AQUARIUM_FISH = 5

// Aquarium v2. The Display tank stays in `slots` (the angler arranges up to MAX_AQUARIUM_FISH
// fish). The server also fills one habitat tank per SpeciesHabitatGroup; the app swipes
// between Display + the four habitat tanks. The order here is the order the server sends the
// tanks in and the order the app shows them in, so it is part of the contract.
export const AQUARIUM_HABITAT_ORDER = ['SUNGAI', 'PAYA_TASIK', 'MUARA_LAUT', 'KOLAM'] as const

// How many fish a habitat tank holds (the server keeps the newest catches). The Display tank
// keeps its own MAX_AQUARIUM_FISH cap; the two are separate limits.
export const MAX_HABITAT_TANK_FISH = 5

// How big a species is, for the aquarium: SMALL <30cm, MEDIUM 30-80cm, LARGE >80cm.
// Predators only chase smaller classes. Optional on SpeciesDictionaryItem (species.ts)
// so older servers/apps that omit it keep parsing; treat missing as MEDIUM / non-predator.
export const SpeciesSizeClass = z.enum(['SMALL', 'MEDIUM', 'LARGE'])
export type SpeciesSizeClass = z.infer<typeof SpeciesSizeClass>

// Error `code`s the scan/confirm/aquarium routes return alongside a 4xx.
export const FishdexErrorCode = z.enum([
  // From servers before the monthly scan budget; kept so their replies still parse.
  'PREMIUM_REQUIRED',
  'DAILY_SCAN_LIMIT',
  // The month's scans are used up. Retry-After says when the next month starts.
  'MONTHLY_SCAN_LIMIT',
  'CATCH_NOT_FOUND',
  'CATCH_NOT_OWNED',
  'CATCH_NOT_PUBLISHED',
  'CATCH_NO_PHOTO',
  // The chosen photoUrl is not one of the catch's own photos (or is not a real photo,
  // e.g. only the video thumbnail). Nothing is sent to the model.
  'INVALID_PHOTO',
  'ALREADY_SCANNED',
  'SPECIES_NOT_FOUND',
  'SPECIES_PROTECTED',
  'NOT_IN_FISHDEX',
  'DUPLICATE_SPECIES',
  'AQUARIUM_TOO_LARGE',
])
export type FishdexErrorCode = z.infer<typeof FishdexErrorCode>

// POST /api/fishdex/scan. `photoUrl` is which of the catch's photos to identify — the
// angler picks it in the scan flow. Optional so app builds released before the picker
// keep working: absent means the server falls back to the catch's first real photo.
// When present it must be one of that catch's real photos (the same set the server
// accepts for a scan — a URL that is not, or only the video thumbnail, is INVALID_PHOTO).
// The scan itself stores nothing, and the FishdexScan record has no photo column, so
// /confirm does not carry the photo: it only needs the catch and the confirmed fish.
export const FishdexScanRequest = z.object({
  catchId: z.string().min(1),
  photoUrl: z.string().min(1).optional(),
})
export type FishdexScanRequest = z.infer<typeof FishdexScanRequest>

export const FishdexConfidence = z.enum(['high', 'low'])
export type FishdexConfidence = z.infer<typeof FishdexConfidence>

// `suggestion` is null when the AI is unsure; every item is a real dictionary fish.
// Nothing is stored by a scan: only /confirm records it.
export const FishdexScanResponse = z.object({
  suggestion: SpeciesDictionaryItem.nullable(),
  confidence: FishdexConfidence,
  alternatives: z.array(SpeciesDictionaryItem),
})
export type FishdexScanResponse = z.infer<typeof FishdexScanResponse>

// POST /api/fishdex/confirm. speciesId is the fish the user settled on (AI's or their
// own pick); aiSpeciesId/aiConfidence record what the model said, for logging.
export const FishdexConfirmRequest = z.object({
  catchId: z.string().min(1),
  speciesId: z.string().min(1),
  aiSpeciesId: z.string().nullable().optional(),
  aiConfidence: z.number().min(0).max(1).nullable().optional(),
})
export type FishdexConfirmRequest = z.infer<typeof FishdexConfirmRequest>

export const FishdexEntry = z.object({
  speciesId: z.string(),
  catchCount: z.number().int().min(1),
  firstCatchId: z.string(),
  firstCaughtAt: z.string(), // ISO datetime
})
export type FishdexEntry = z.infer<typeof FishdexEntry>

export const FishdexConfirmResponse = z.object({
  entry: FishdexEntry,
  isNewUnlock: z.boolean(),
  caughtCount: z.number().int().min(0),
  totalCollectible: z.number().int().min(0),
  // True when the aquarium already holds MAX_AQUARIUM_FISH: the app asks which to swap.
  aquariumFull: z.boolean(),
})
export type FishdexConfirmResponse = z.infer<typeof FishdexConfirmResponse>

// GET /api/fishdex/me — every dictionary fish. `collectible` is false for PROTECTED fish
// (they never count). Not-caught fish have catchCount 0.
export const FishdexSpeciesItem = SpeciesDictionaryItem.extend({
  caught: z.boolean(),
  catchCount: z.number().int().min(0),
  collectible: z.boolean(),
})
export type FishdexSpeciesItem = z.infer<typeof FishdexSpeciesItem>

export const FishdexMeResponse = z.object({
  species: z.array(FishdexSpeciesItem),
  caughtCount: z.number().int().min(0),
  totalCollectible: z.number().int().min(0),
})
export type FishdexMeResponse = z.infer<typeof FishdexMeResponse>

// GET /api/fishdex/eligible-catches — own published, photographed, unscanned catches.
export const FishdexEligibleCatch = z.object({
  id: z.string(),
  speciesName: z.string().nullable(),
  photoUrl: z.string(),
  caughtAt: z.string(), // ISO datetime
})
export type FishdexEligibleCatch = z.infer<typeof FishdexEligibleCatch>

export const FishdexEligibleCatchesResponse = z.object({
  catches: z.array(FishdexEligibleCatch),
})
export type FishdexEligibleCatchesResponse = z.infer<typeof FishdexEligibleCatchesResponse>

// GET /api/users/[id]/aquarium — public. Up to MAX_AQUARIUM_FISH slots, ordered by position.
export const AquariumSlot = z.object({
  position: z.number().int().min(0).max(MAX_AQUARIUM_FISH - 1),
  speciesId: z.string(),
  slug: z.string(),
  malayName: z.string(),
  englishName: z.string().nullable(),
  illustrationUrl: z.string().nullable(),
  isPredator: z.boolean(),
  sizeClass: SpeciesSizeClass,
  // Optional so servers that do not send it yet still validate (Aquarium v2, step B); a
  // missing value means "no habitat known", so the fish is not in a habitat tank.
  habitatGroups: z.array(SpeciesHabitatGroup).optional(),
})
export type AquariumSlot = z.infer<typeof AquariumSlot>

// The same fish, as it appears in a habitat tank: a slot without the Display tank's
// `position`. Derived with .omit so the two shapes cannot drift apart.
export const AquariumFish = AquariumSlot.omit({ position: true })
export type AquariumFish = z.infer<typeof AquariumFish>

// One habitat tank. The server computes which fish belong in it from their habitatGroups.
export const AquariumHabitatTank = z.object({
  habitat: SpeciesHabitatGroup,
  fish: z.array(AquariumFish).max(MAX_HABITAT_TANK_FISH),
})
export type AquariumHabitatTank = z.infer<typeof AquariumHabitatTank>

export const AquariumResponse = z.object({
  slots: z.array(AquariumSlot).max(MAX_AQUARIUM_FISH),
  // Aquarium v2. Optional so an app on this contract keeps working against a server that
  // has not shipped step B yet: a missing value means four empty habitat tanks. When sent,
  // all 4 habitats are always present, in AQUARIUM_HABITAT_ORDER (SUNGAI, PAYA_TASIK,
  // MUARA_LAUT, KOLAM); each `fish` holds at most MAX_HABITAT_TANK_FISH entries, newest
  // catch first.
  habitatTanks: z.array(AquariumHabitatTank).max(AQUARIUM_HABITAT_ORDER.length).optional(),
})
export type AquariumResponse = z.infer<typeof AquariumResponse>

// PUT /api/aquarium — replaces the caller's tank. Ordered; position = index. Each id must
// be in the caller's Fishdex; duplicates are refused. Responds with the saved tank.
export const UpdateAquariumRequest = z.object({
  speciesIds: z.array(z.string().min(1)).max(MAX_AQUARIUM_FISH),
})
export type UpdateAquariumRequest = z.infer<typeof UpdateAquariumRequest>

export const UpdateAquariumResponse = AquariumResponse
export type UpdateAquariumResponse = AquariumResponse
