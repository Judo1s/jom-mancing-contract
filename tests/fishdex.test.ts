import { describe, it, expect } from 'vitest'
import {
  AQUARIUM_HABITAT_ORDER,
  AquariumFish,
  AquariumResponse,
  AquariumSlot,
  MAX_AQUARIUM_FISH,
  MAX_HABITAT_TANK_FISH,
  FishdexConfirmRequest,
  FishdexConfirmResponse,
  FishdexEligibleCatchesResponse,
  FishdexErrorCode,
  FishdexMeResponse,
  FishdexScanRequest,
  FishdexScanResponse,
  UpdateAquariumRequest,
} from '../src/fishdex'
import { SpeciesDictionaryItem } from '../src/species'

const item = {
  id: 's1',
  slug: 'toman',
  malayName: 'Toman',
  englishName: 'Giant snakehead',
  scientificName: 'Channa micropeltes',
  otherNames: [],
  habitatGroups: ['PAYA_TASIK'],
  status: 'OK',
  warnings: [],
  illustrationUrl: null,
}

describe('SpeciesDictionaryItem aquarium fields', () => {
  it('still parses without isPredator/sizeClass (older servers)', () => {
    expect(SpeciesDictionaryItem.parse(item).sizeClass).toBeUndefined()
  })
  it('accepts and validates them', () => {
    expect(SpeciesDictionaryItem.parse({ ...item, isPredator: true, sizeClass: 'LARGE' }).sizeClass).toBe('LARGE')
    expect(() => SpeciesDictionaryItem.parse({ ...item, sizeClass: 'HUGE' })).toThrow()
  })
})

describe('scan', () => {
  it('requires a catchId', () => {
    expect(() => FishdexScanRequest.parse({})).toThrow()
    expect(FishdexScanRequest.parse({ catchId: 'c1' }).catchId).toBe('c1')
  })
  it('photoUrl is optional, so older app builds (catchId only) keep working', () => {
    const r = FishdexScanRequest.parse({ catchId: 'c1' })
    expect(r.photoUrl).toBeUndefined()
    expect('photoUrl' in r).toBe(false)
  })
  it('accepts the catch photo the angler chose to scan', () => {
    const url = 'https://cdn.example.com/catches/c1/2.jpg'
    expect(FishdexScanRequest.parse({ catchId: 'c1', photoUrl: url }).photoUrl).toBe(url)
  })
  it('rejects an empty photoUrl (send the field or omit it, never blank)', () => {
    expect(() => FishdexScanRequest.parse({ catchId: 'c1', photoUrl: '' })).toThrow()
  })
  it('accepts an unsure result with no suggestion', () => {
    const r = FishdexScanResponse.parse({ suggestion: null, confidence: 'low', alternatives: [item] })
    expect(r.suggestion).toBeNull()
  })
  it('rejects an unknown confidence', () => {
    expect(() => FishdexScanResponse.parse({ suggestion: item, confidence: 'medium', alternatives: [] })).toThrow()
  })
})

describe('error codes', () => {
  it('has INVALID_PHOTO for a photo that is not one of the catch photos', () => {
    expect(FishdexErrorCode.parse('INVALID_PHOTO')).toBe('INVALID_PHOTO')
    expect(() => FishdexErrorCode.parse('PHOTO_NOT_FOUND')).toThrow()
  })
  it('keeps every earlier code, so older app builds still recognise them', () => {
    for (const code of ['CATCH_NO_PHOTO', 'ALREADY_SCANNED', 'SPECIES_PROTECTED', 'AQUARIUM_TOO_LARGE']) {
      expect(FishdexErrorCode.parse(code)).toBe(code)
    }
  })
})

describe('confirm', () => {
  it('ai fields are optional', () => {
    expect(FishdexConfirmRequest.parse({ catchId: 'c1', speciesId: 's1' }).aiSpeciesId).toBeUndefined()
    expect(FishdexConfirmRequest.parse({ catchId: 'c1', speciesId: 's1', aiSpeciesId: null, aiConfidence: 0.8 }).aiConfidence).toBe(0.8)
  })
  it('rejects an out-of-range confidence or empty speciesId', () => {
    expect(() => FishdexConfirmRequest.parse({ catchId: 'c1', speciesId: 's1', aiConfidence: 2 })).toThrow()
    expect(() => FishdexConfirmRequest.parse({ catchId: 'c1', speciesId: '' })).toThrow()
  })
  it('parses the response', () => {
    const r = FishdexConfirmResponse.parse({
      entry: { speciesId: 's1', catchCount: 1, firstCatchId: 'c1', firstCaughtAt: '2026-12-07T00:00:00Z' },
      isNewUnlock: true,
      caughtCount: 12,
      totalCollectible: 34,
      aquariumFull: false,
    })
    expect(r.isNewUnlock).toBe(true)
  })
})

describe('fishdex me', () => {
  it('parses items with caught state', () => {
    const r = FishdexMeResponse.parse({
      species: [{ ...item, caught: false, catchCount: 0, collectible: false }],
      caughtCount: 0,
      totalCollectible: 0,
    })
    expect(r.species[0].collectible).toBe(false)
  })

  const me = (extra: Record<string, unknown>) =>
    FishdexMeResponse.parse({
      species: [{ ...item, ...extra, caught: true, catchCount: 2, collectible: true }],
      caughtCount: 1,
      totalCollectible: 34,
    }).species[0]

  it('parses the photo fields when present', () => {
    const photo = {
      photoUrl: 'https://cdn.example.com/species-photos/toman-abc123.webp',
      photoCredit: 'Foto: George Chernilevsky / Wikimedia Commons, Public domain',
      photoSourceUrl: 'https://commons.wikimedia.org/wiki/File:Channa_micropeltes_2012_G1.jpg',
    }
    expect(me(photo)).toMatchObject(photo)
  })
  it('parses the photo fields as null', () => {
    const noPhoto = { photoUrl: null, photoCredit: null, photoSourceUrl: null }
    expect(me(noPhoto)).toMatchObject(noPhoto)
  })
  it('still parses items without the photo fields (older servers)', () => {
    expect(me({}).photoSourceUrl).toBeUndefined()
  })

  it('parses illustrationGreyUrl when present', () => {
    const url = 'https://cdn.example.com/species-illustrations/toman-grey.webp'
    expect(me({ illustrationGreyUrl: url }).illustrationGreyUrl).toBe(url)
  })
  it('parses illustrationGreyUrl as null', () => {
    expect(me({ illustrationGreyUrl: null }).illustrationGreyUrl).toBeNull()
  })
  it('still parses items without illustrationGreyUrl (older servers)', () => {
    const r = me({})
    expect(r.illustrationGreyUrl).toBeUndefined()
    expect('illustrationGreyUrl' in r).toBe(false)
  })
  it('rejects a non-string illustrationGreyUrl', () => {
    expect(() => me({ illustrationGreyUrl: 42 })).toThrow()
  })
})

describe('aquarium stays unchanged by species photos', () => {
  it('AquariumSlot has no photo fields (they are stripped, not added)', () => {
    const slot = {
      position: 0, speciesId: 's1', slug: 'toman', malayName: 'Toman', englishName: null,
      illustrationUrl: null, isPredator: true, sizeClass: 'LARGE', photoUrl: 'https://x/y.webp',
    }
    expect('photoUrl' in AquariumSlot.parse(slot)).toBe(false)
  })
  it('AquariumSlot has no illustrationGreyUrl (stripped, not added)', () => {
    const slot = {
      position: 0, speciesId: 's1', slug: 'toman', malayName: 'Toman', englishName: null,
      illustrationUrl: null, isPredator: true, sizeClass: 'LARGE', illustrationGreyUrl: 'https://x/g.webp',
    }
    expect('illustrationGreyUrl' in AquariumSlot.parse(slot)).toBe(false)
  })
})

describe('eligible catches', () => {
  it('requires a photo url', () => {
    expect(FishdexEligibleCatchesResponse.parse({ catches: [{ id: 'c1', speciesName: null, photoUrl: 'https://x/y.jpg', caughtAt: 'x' }] }).catches).toHaveLength(1)
    expect(() => FishdexEligibleCatchesResponse.parse({ catches: [{ id: 'c1', speciesName: null, photoUrl: null, caughtAt: 'x' }] })).toThrow()
  })
})

describe('aquarium', () => {
  const slot = (position: number) => ({
    position,
    speciesId: `s${position}`,
    slug: `fish-${position}`,
    malayName: 'Toman',
    englishName: null,
    illustrationUrl: null,
    isPredator: true,
    sizeClass: 'LARGE',
  })
  it('accepts up to 5 slots and rejects 6', () => {
    expect(AquariumResponse.parse({ slots: [0, 1, 2, 3, 4].map(slot) }).slots).toHaveLength(5)
    expect(() => AquariumResponse.parse({ slots: [0, 1, 2, 3, 4, 5].map(slot) })).toThrow()
  })
  it('rejects a position outside 0-4', () => {
    expect(() => AquariumResponse.parse({ slots: [slot(5)] })).toThrow()
  })
  it('PUT body: max 5 ids, empty allowed', () => {
    expect(UpdateAquariumRequest.parse({ speciesIds: [] }).speciesIds).toEqual([])
    expect(() => UpdateAquariumRequest.parse({ speciesIds: ['a', 'b', 'c', 'd', 'e', 'f'] })).toThrow()
  })
})

describe('aquarium habitat tanks', () => {
  // The Display tank fish, as the server has sent it since 0.60.0 (no habitatGroups yet).
  const slot = (position = 0) => ({
    position,
    speciesId: `s${position}`,
    slug: `fish-${position}`,
    malayName: 'Toman',
    englishName: null,
    illustrationUrl: null,
    isPredator: true,
    sizeClass: 'LARGE',
  })
  const fish = (speciesId: string) => {
    const { position, ...rest } = slot(0)
    return { ...rest, speciesId }
  }
  const tanks = [
    { habitat: 'SUNGAI', fish: [fish('s1')] },
    { habitat: 'PAYA_TASIK', fish: [] },
    { habitat: 'MUARA_LAUT', fish: [] },
    { habitat: 'KOLAM', fish: [] },
  ]

  it('keeps MAX_AQUARIUM_FISH at 5 and has its own habitat cap + order', () => {
    expect(MAX_AQUARIUM_FISH).toBe(5)
    expect(MAX_HABITAT_TANK_FISH).toBe(5)
    expect([...AQUARIUM_HABITAT_ORDER]).toEqual(['SUNGAI', 'PAYA_TASIK', 'MUARA_LAUT', 'KOLAM'])
  })

  it('parses a response from a server that does not send habitatTanks yet', () => {
    const r = AquariumResponse.parse({ slots: [slot()] })
    expect(r.habitatTanks).toBeUndefined()
    expect('habitatTanks' in r).toBe(false)
  })

  it('parses a response with all four habitat tanks, in contract order', () => {
    const r = AquariumResponse.parse({ slots: [slot()], habitatTanks: tanks })
    expect(r.habitatTanks?.map((t) => t.habitat)).toEqual([...AQUARIUM_HABITAT_ORDER])
    expect(r.habitatTanks?.[0].fish[0].speciesId).toBe('s1')
  })

  it('still parses slots without habitatGroups (older servers)', () => {
    const r = AquariumResponse.parse({ slots: [slot()], habitatTanks: tanks })
    expect(r.slots[0].habitatGroups).toBeUndefined()
  })

  it('accepts habitatGroups and rejects a habitat outside the enum', () => {
    const parsed = AquariumResponse.parse({ slots: [{ ...slot(), habitatGroups: ['SUNGAI', 'KOLAM'] }] })
    expect(parsed.slots[0].habitatGroups).toEqual(['SUNGAI', 'KOLAM'])
    expect(() => AquariumResponse.parse({ slots: [{ ...slot(), habitatGroups: ['LAUT_DALAM'] }] })).toThrow()
    AquariumFish.parse({ ...fish('s1'), habitatGroups: ['MUARA_LAUT'] })
    expect(() => AquariumFish.parse({ ...fish('s1'), habitatGroups: ['TASIK'] })).toThrow()
  })

  it('rejects a habitat outside the enum in habitatTanks', () => {
    const bad = [{ ...tanks[0], habitat: 'LAUT_DALAM' }, ...tanks.slice(1)]
    expect(() => AquariumResponse.parse({ slots: [], habitatTanks: bad })).toThrow()
  })

  it('AquariumFish is exactly a slot minus position', () => {
    const slotKeys = Object.keys(AquariumSlot.shape).sort()
    const fishKeys = Object.keys(AquariumFish.shape).sort()
    expect(slotKeys.filter((k) => k !== 'position')).toEqual(fishKeys)
    // Nothing else changes: whatever a slot accepts, a fish accepts once position is gone.
    const { position, ...asFish } = slot()
    expect(AquariumFish.parse(asFish)).toEqual(asFish)
    expect(AquariumFish.parse({ ...asFish, habitatGroups: ['PAYA_TASIK'] }).habitatGroups).toEqual(['PAYA_TASIK'])
  })

  it('caps a habitat tank at MAX_HABITAT_TANK_FISH fish', () => {
    const five = Array.from({ length: MAX_HABITAT_TANK_FISH }, (_, i) => fish(`s${i}`))
    expect(AquariumResponse.parse({ slots: [], habitatTanks: [{ habitat: 'KOLAM', fish: five }] }).habitatTanks?.[0].fish).toHaveLength(5)
    expect(() => AquariumResponse.parse({ slots: [], habitatTanks: [{ habitat: 'KOLAM', fish: [...five, fish('s5')] }] })).toThrow()
  })

  it('caps the tank list at the four habitats', () => {
    const fiveTanks = [...tanks, { habitat: 'SUNGAI', fish: [] }]
    expect(AquariumResponse.parse({ slots: [], habitatTanks: tanks }).habitatTanks).toHaveLength(4)
    expect(() => AquariumResponse.parse({ slots: [], habitatTanks: fiveTanks })).toThrow()
  })
})
