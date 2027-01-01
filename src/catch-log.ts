import { z } from 'zod'
import { speciesKey } from './kolam'
import { CatchSharingFields, CatchVideoResponseFields, MAX_CATCH_VIDEO_BYTES, MAX_CATCH_VIDEO_SECONDS } from './common'

// POST /api/uploads/presign — 'catches' (default) or 'profile'. kolam-photos stay
// out of reach of this user-facing endpoint; they're still seeded/managed directly.
export const PresignUploadRequest = z.object({
  contentType: z.string().min(1),
  folder: z.enum(['catches', 'profile']).default('catches'),
})
export type PresignUploadRequest = z.infer<typeof PresignUploadRequest>

export const PresignUploadResponse = z.object({
  uploadUrl: z.string(),
  publicUrl: z.string(),
})
export type PresignUploadResponse = z.infer<typeof PresignUploadResponse>

export const CatchVideoContentType = z.enum(['video/mp4', 'video/quicktime'])
export type CatchVideoContentType = z.infer<typeof CatchVideoContentType>

// POST /api/uploads/video-presign — the bytes go straight from the phone to storage,
// never through the API. R2 does not support presigned POST policies, so this is a
// presigned PUT whose signature covers Content-Type and Content-Length: the client must
// PUT exactly `sizeBytes` bytes with exactly `contentType`, or storage answers 403. Then
// it sends `publicUrl` as the catch's videoUrl. The thumbnail goes through the normal
// image presign ('catches').
export const PresignVideoUploadRequest = z.object({
  contentType: CatchVideoContentType,
  sizeBytes: z.number().int().positive().max(MAX_CATCH_VIDEO_BYTES),
  durationMs: z.number().int().positive().max(MAX_CATCH_VIDEO_SECONDS * 1000),
})
export type PresignVideoUploadRequest = z.infer<typeof PresignVideoUploadRequest>

export const PresignVideoUploadResponse = z.object({
  uploadUrl: z.string(),
  publicUrl: z.string(),
})
export type PresignVideoUploadResponse = z.infer<typeof PresignVideoUploadResponse>


// A catch can hold several kinds of fish: one "main" fish (`speciesName`, the one the
// weight and length belong to and the only one leaderboards rank) plus extras in
// `otherSpeciesNames`. MAX_CATCH_SPECIES counts the main fish too, so up to 9 extras.
export const MAX_CATCH_SPECIES = 10
// Applies to each extra name. (`speciesName` itself has never been length-capped, and
// stays that way so old catches and old app builds keep validating.)
export const MAX_SPECIES_NAME_LENGTH = 60

/**
 * Cleans the species a catch is saved with: trims every name and collapses inner spaces, drops blanks, removes
 * duplicates by speciesKey (case, spacing and a leading "Ikan " ignored), drops any extra equal to the main fish, and caps the
 * extras so main + extras never exceeds MAX_CATCH_SPECIES. Missing extras read as empty,
 * which is what an app build from before the field sends. Used by the server on save
 * and by the app before it sends.
 */
export function normalizeCatchSpecies(input: {
  speciesName?: string | null
  otherSpeciesNames?: readonly string[] | null
}): { speciesName: string | null; otherSpeciesNames: string[] } {
  const main = input.speciesName?.trim() || null
  // Same key the leaderboards group by, so "Patin", "patin ", "Ikan Patin" and
  // "Patin   Mekong" vs "patin mekong" are each one fish.
  const seen = new Set<string>()
  if (main) seen.add(speciesKey(main))
  const others: string[] = []
  for (const raw of input.otherSpeciesNames ?? []) {
    const name = raw.trim().replace(/\s+/g, ' ')
    const key = speciesKey(name)
    if (!key || seen.has(key)) continue
    seen.add(key)
    others.push(name)
  }
  return { speciesName: main, otherSpeciesNames: others.slice(0, MAX_CATCH_SPECIES - 1) }
}

// Who may see a catch's pin (its private spot's name and coordinates) on the post.
// Only meaningful when the catch's spot is one of the angler's own private spots;
// kolam and public-spot catches ignore it. 'FRIENDS' means mutual follows (each follows
// the other). The owner always sees their own pin. See Jom-Mancing-Server lib/catch-location.
export const CatchLocationVisibility = z.enum(['PUBLIC', 'FRIENDS', 'PRIVATE'])
export type CatchLocationVisibility = z.infer<typeof CatchLocationVisibility>

// POST /api/catches
export const CreateCatchRequest = z.object({
  title: z.string().trim().min(1).max(120).nullable().optional(),
  // Free text, not a picker off the Species lookup table — there are far too many
  // local fish names/variants for a fixed list to cover.
  speciesName: z.string().trim().min(1).nullable().optional(),
  // The extra fish on the catch (see MAX_CATCH_SPECIES). Optional so app builds from
  // before the field keep working, and deliberately without a Zod default: on an edit
  // the server must tell "absent" (an old build, leave the stored extras alone) from
  // `[]` (the angler removed them all). Absent reads as empty on create. The server
  // normalizes it (normalizeCatchSpecies) and refuses extras on a catch with no main fish.
  otherSpeciesNames: z.array(z.string().max(MAX_SPECIES_NAME_LENGTH)).max(MAX_CATCH_SPECIES - 1).optional(),
  spotId: z.string().nullable().optional(),
  // A catch carries up to MAX_CATCH_PHOTOS images. `photoUrl` is the first of them,
  // kept as its own field so app builds released before multi-photo keep rendering
  // (and so the notification thumbnail query stays a single column read).
  photoUrl: z.string().nullable().optional(),
  photoUrls: z.array(z.string()).max(5).optional(),
  // At most one video (see MAX_CATCH_VIDEO_SECONDS). Optional so older app builds keep
  // working; on PATCH, absent leaves the stored video alone and null removes it.
  videoUrl: z.string().nullable().optional(),
  videoThumbUrl: z.string().nullable().optional(),
  videoDurationMs: z.number().int().min(1).max(MAX_CATCH_VIDEO_SECONDS * 1000).nullable().optional(),
  weightGrams: z.number().int().positive().nullable().optional(),
  lengthMm: z.number().int().positive().nullable().optional(),
  baitUsed: z.string().nullable().optional(),
  // The tackle it came on ("7 ft rod, 3000 reel, 20 lb braid"). Free text like
  // baitUsed, and as optional: older app builds never send it.
  setupUsed: z.string().trim().max(200).nullable().optional(),
  note: z.string().nullable().optional(),
  // "Balik kosong": a trip that caught nothing, which a post naming no fish cannot say by
  // itself (anglers post plain updates too). The server ignores it on a post that names a
  // fish. Optional for older app builds; on PATCH, absent leaves the stored value alone.
  noFish: z.boolean().optional(),
  caughtAt: z.string(), // ISO datetime
  // "Publish to the Activity feed" vs "just log it" toggle on the create form —
  // defaults to published, matching the pre-toggle behavior.
  published: z.boolean().default(true),
  // Opt-in to a kolam's leaderboard, shown as its own toggle only when the picked spot
  // is a kolam. Defaults true so the common case (auto-verify at an unowned kolam)
  // stays a single tap, same reasoning as `published` defaulting to shown. Independent
  // of `spotId`: false keeps the location on the catch but the resolver leaves it
  // PENDING forever, so it never ranks and never reaches an owner's queue — see
  // resolveCatchVerification.
  submittedForVerification: z.boolean().default(true),
  // Who sees the pin when `spotId` is the angler's own private spot. Optional so app
  // builds from before the field keep working: the server then stores null, which keeps
  // today's behaviour (a catch at a private spot stays out of everyone else's feeds).
  // On PATCH, absent leaves the stored value alone; null is not accepted.
  locationVisibility: CatchLocationVisibility.optional(),
})
export type CreateCatchRequest = z.infer<typeof CreateCatchRequest>

// Caps the picker's selectionLimit, the create/update payload, and the carousel. A
// video takes one of these slots.
export const MAX_CATCH_PHOTOS = 5

export const CatchStatus = z.enum(['PENDING', 'VERIFIED', 'REJECTED'])
export type CatchStatus = z.infer<typeof CatchStatus>

// What the pinned spot is, for the client to decide whether the leaderboard toggle
// applies at all — a bare spotId/spotName can't tell a kolam from a private pin.
// 'other' covers the rare non-kolam public spot (e.g. a river) that predates or falls
// outside SpotPicker's kolam-or-private listing; the client treats it like 'private'
// (no leaderboard, hide the toggle).
export const SpotKind = z.enum(['kolam', 'private', 'other'])
export type SpotKind = z.infer<typeof SpotKind>

// GET /api/catches/me
export const CatchLogItem = z.object({
  id: z.string(),
  title: z.string().nullable(),
  speciesName: z.string().nullable(),
  // Extra fish on the same catch; the weight/length belong to `speciesName`. Empty when
  // there are none. Parsing defaults it to [], but the app casts responses instead of
  // parsing them, so against a server that predates the field it can be undefined at
  // runtime: read it with `?? []`.
  otherSpeciesNames: z.array(z.string()).default([]),
  spotName: z.string().nullable(),
  // The pinned spot's id, not just its name. `spotName` alone is not enough: the app's
  // edit form is built entirely from a CatchLogItem and PATCH writes
  // `spotId: body.spotId ?? null`, so without this an angler editing any field of a
  // pinned catch would silently unpin it from the kolam and drop off the leaderboard.
  spotId: z.string().nullable(),
  // Null when spotId is null. Lets the edit form show/hide the leaderboard toggle
  // without a second round trip — see the CreateCatchRequest note on
  // submittedForVerification.
  spotKind: SpotKind.nullable(),
  photoUrl: z.string().nullable(),
  photoUrls: z.array(z.string()),
  ...CatchVideoResponseFields,
  weightGrams: z.number().int().nullable(),
  lengthMm: z.number().int().nullable(),
  baitUsed: z.string().nullable(),
  setupUsed: z.string().nullable(),
  note: z.string().nullable(),
  // Optional so a response from an older server still parses.
  noFish: z.boolean().optional(),
  caughtAt: z.string(), // ISO datetime
  status: CatchStatus,
  // Set only on a REJECTED catch — the owner's reason, shown to the angler on their
  // catch log so a rejection is not indistinguishable from a bug.
  rejectionReason: z.string().nullable(),
  published: z.boolean(),
  submittedForVerification: z.boolean(),
  // Who sees the pin of a private-spot catch. Null on catches logged before the field
  // existed and on catches whose spot is not a private spot. Optional so a response
  // from an older server still parses.
  locationVisibility: CatchLocationVisibility.nullable().optional(),
  // Same kudos-style Strike counts the public feed shows (see FriendsFeedItem) — an
  // angler can strike their own catch too, so this carries a real count/flag rather
  // than being omitted.
  strikeCount: z.number().int(),
  struckByMe: z.boolean(),
  ...CatchSharingFields,
})
export type CatchLogItem = z.infer<typeof CatchLogItem>

export const CatchLogListResponse = z.object({
  catches: z.array(CatchLogItem),
})
export type CatchLogListResponse = z.infer<typeof CatchLogListResponse>
