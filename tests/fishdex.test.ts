import { describe, it, expect } from 'vitest'
import {
  AquariumResponse,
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
