import { z } from 'zod'

// Curated species catalog — distinct from Catch.speciesName (free text, too many
// local name variants to gate — see catch-log.ts) and Kolam stock releases already
// referencing Species.id. This powers a picker for the kolam-owner admin dashboard's
// stock-release form specifically, not the mobile catch-logging flow.

// GET /api/species
export const SpeciesItem = z.object({
  id: z.string(),
  malayName: z.string(),
  englishName: z.string().nullable(),
})
export type SpeciesItem = z.infer<typeof SpeciesItem>

export const SpeciesListResponse = z.object({
  species: z.array(SpeciesItem),
})
export type SpeciesListResponse = z.infer<typeof SpeciesListResponse>

// POST /api/species — lets a kolam owner add a species that isn't in the catalog yet
// when recording a stock release. Idempotent on malayName: creating one that already
// exists (case-insensitive) returns the existing row instead of erroring or duplicating.
export const CreateSpeciesRequest = z.object({
  malayName: z.string().min(1),
  englishName: z.string().nullable().optional(),
})
export type CreateSpeciesRequest = z.infer<typeof CreateSpeciesRequest>

// ---------------------------------------------------------------------------
// Fish dictionary (Ensiklopedia Ikan). Read-only reference pages built on the same
// Species rows, so a dictionary entry and a stock-release/onboarding pick are one
// fish, not two catalogs that drift. Only rows with dictionary content are listed.
// Text comes back in one language, picked by the X-App-Language header (en/ms).

// A fish can belong to more than one group (patin lives in rivers and in kolam).
export const SpeciesHabitatGroup = z.enum(['PAYA_TASIK', 'SUNGAI', 'MUARA_LAUT', 'KOLAM'])
export type SpeciesHabitatGroup = z.infer<typeof SpeciesHabitatGroup>

// The traffic-light badge: OK to keep / rules, seasons or decline apply / protected,
// prohibited or do not keep. Drives whether "how to catch" is shown at all.
export const SpeciesStatus = z.enum(['OK', 'CAUTION', 'PROTECTED'])
export type SpeciesStatus = z.infer<typeof SpeciesStatus>

export const SpeciesWarning = z.enum(['CIGUATERA', 'VENOMOUS', 'DANGEROUS_BEAK', 'INVASIVE', 'PROHIBITED'])
export type SpeciesWarning = z.infer<typeof SpeciesWarning>

// Fixed section kinds so the app owns the headings and icons (and their translation);
// the text is data. A kind can repeat (a fish can have a belief and a folk tale).
export const SpeciesSectionKind = z.enum([
  'taxonomy',
  'habitat',
  'size',
  'identification',
  'funFact',
  'localStory',
  'howToCatch',
  'baits',
  'legal',
  'iucn',
  'eating',
  'note',
])
export type SpeciesSectionKind = z.infer<typeof SpeciesSectionKind>

// `text` may carry *italic* and **bold** markers (scientific names, key warnings).
export const SpeciesSection = z.object({
  kind: SpeciesSectionKind,
  text: z.string().min(1),
})
export type SpeciesSection = z.infer<typeof SpeciesSection>

export const SpeciesSource = z.object({
  label: z.string(),
  // http(s) only: the app opens this as a link, and z.string().url() also accepts javascript: and data:.
  url: z.string().url().refine((u) => /^https?:\/\//i.test(u), 'Must be an http(s) URL'),
})
export type SpeciesSource = z.infer<typeof SpeciesSource>

// GET /api/species/dictionary
export const SpeciesDictionaryItem = z.object({
  id: z.string(),
  slug: z.string(),
  malayName: z.string(),
  englishName: z.string().nullable(),
  scientificName: z.string().nullable(),
  otherNames: z.array(z.string()),
  habitatGroups: z.array(SpeciesHabitatGroup),
  status: SpeciesStatus,
  warnings: z.array(SpeciesWarning),
  // Our own drawn illustration, not the Wikimedia photo (imageUrl) the chat uses.
  // Null until the artwork exists; the app shows a placeholder.
  illustrationUrl: z.string().nullable(),
  // The greyscale copy of the drawing above, which the Fishdex shows for fish not caught
  // yet. Null when there is no drawing. Optional so older servers that omit it still parse.
  illustrationGreyUrl: z.string().nullable().optional(),
  // A real photo cutout of the fish (WebP, transparent), separate from the drawing above
  // and from the chat's Wikimedia imageUrl. photoCredit is the ready credit line shown
  // under the photo; photoSourceUrl is the Commons/iNaturalist page it links to. Null when
  // the fish has no photo yet. Optional so older servers that omit them still parse.
  photoUrl: z.string().nullable().optional(),
  photoCredit: z.string().nullable().optional(),
  photoSourceUrl: z.string().nullable().optional(),
  // Aquarium behaviour (see fishdex.ts). Optional so older servers that omit them still
  // parse; a missing value means non-predator / MEDIUM.
  isPredator: z.boolean().optional(),
  sizeClass: z.enum(['SMALL', 'MEDIUM', 'LARGE']).optional(),
})
export type SpeciesDictionaryItem = z.infer<typeof SpeciesDictionaryItem>

export const SpeciesDictionaryListResponse = z.object({
  species: z.array(SpeciesDictionaryItem),
})
export type SpeciesDictionaryListResponse = z.infer<typeof SpeciesDictionaryListResponse>

// GET /api/species/dictionary/[slug]
export const SpeciesDictionaryDetail = SpeciesDictionaryItem.extend({
  sections: z.array(SpeciesSection),
  sources: z.array(SpeciesSource),
})
export type SpeciesDictionaryDetail = z.infer<typeof SpeciesDictionaryDetail>

export const SpeciesDictionaryDetailResponse = z.object({
  species: SpeciesDictionaryDetail,
})
export type SpeciesDictionaryDetailResponse = z.infer<typeof SpeciesDictionaryDetailResponse>
