import { describe, it, expect } from 'vitest'
import { SpeciesDictionaryDetailResponse, SpeciesDictionaryListResponse } from '../src/species'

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

describe('SpeciesDictionaryListResponse', () => {
  it('accepts a list item without artwork', () => {
    expect(SpeciesDictionaryListResponse.parse({ species: [item] }).species[0].illustrationUrl).toBeNull()
  })

  it('rejects an unknown status or habitat group', () => {
    expect(() => SpeciesDictionaryListResponse.parse({ species: [{ ...item, status: 'MAYBE' }] })).toThrow()
    expect(() => SpeciesDictionaryListResponse.parse({ species: [{ ...item, habitatGroups: ['POOL'] }] })).toThrow()
  })
})

const photo = {
  photoUrl: 'https://cdn.example.com/species-photos/toman-abc123.webp',
  photoCredit: 'Foto: George Chernilevsky / Wikimedia Commons, Public domain',
  photoSourceUrl: 'https://commons.wikimedia.org/wiki/File:Channa_micropeltes_2012_G1.jpg',
}
const noPhoto = { photoUrl: null, photoCredit: null, photoSourceUrl: null }

describe('species photo fields', () => {
  const detail = { ...item, sections: [], sources: [] }

  it('list item: parses the photo fields when present', () => {
    expect(SpeciesDictionaryListResponse.parse({ species: [{ ...item, ...photo }] }).species[0]).toMatchObject(photo)
  })
  it('list item: parses them as null', () => {
    expect(SpeciesDictionaryListResponse.parse({ species: [{ ...item, ...noPhoto }] }).species[0]).toMatchObject(noPhoto)
  })
  it('list item: still parses without them (older servers)', () => {
    expect(SpeciesDictionaryListResponse.parse({ species: [item] }).species[0].photoUrl).toBeUndefined()
  })

  it('detail: parses the photo fields when present', () => {
    expect(SpeciesDictionaryDetailResponse.parse({ species: { ...detail, ...photo } }).species).toMatchObject(photo)
  })
  it('detail: parses them as null', () => {
    expect(SpeciesDictionaryDetailResponse.parse({ species: { ...detail, ...noPhoto } }).species).toMatchObject(noPhoto)
  })
  it('detail: still parses without them (older servers)', () => {
    expect(SpeciesDictionaryDetailResponse.parse({ species: detail }).species.photoCredit).toBeUndefined()
  })

  it('rejects a non-string photo field', () => {
    expect(() => SpeciesDictionaryListResponse.parse({ species: [{ ...item, photoUrl: 42 }] })).toThrow()
  })
})

describe('illustrationGreyUrl', () => {
  const url = 'https://cdn.example.com/species-illustrations/toman-grey.webp'
  const list = (extra: Record<string, unknown>) =>
    SpeciesDictionaryListResponse.parse({ species: [{ ...item, ...extra }] }).species[0]

  it('list item: parses it when present', () => {
    expect(list({ illustrationGreyUrl: url }).illustrationGreyUrl).toBe(url)
  })
  it('list item: parses it as null', () => {
    expect(list({ illustrationGreyUrl: null }).illustrationGreyUrl).toBeNull()
  })
  it('list item: still parses without it (older servers)', () => {
    expect(list({}).illustrationGreyUrl).toBeUndefined()
  })
  it('detail: parses it when present', () => {
    const species = { ...item, sections: [], sources: [], illustrationGreyUrl: url }
    expect(SpeciesDictionaryDetailResponse.parse({ species }).species.illustrationGreyUrl).toBe(url)
  })
})

describe('SpeciesDictionaryDetailResponse', () => {
  it('accepts sections and sources', () => {
    const species = {
      ...item,
      sections: [{ kind: 'funFact', text: 'Breathes air.' }],
      sources: [{ label: 'FishBase', url: 'https://fishbase.se/summary/344' }],
    }
    expect(SpeciesDictionaryDetailResponse.parse({ species }).species.sections).toHaveLength(1)
  })

  it('rejects an empty section or an unknown section kind', () => {
    const base = { ...item, sources: [] }
    expect(() => SpeciesDictionaryDetailResponse.parse({ species: { ...base, sections: [{ kind: 'funFact', text: '' }] } })).toThrow()
    expect(() => SpeciesDictionaryDetailResponse.parse({ species: { ...base, sections: [{ kind: 'recipe', text: 'x' }] } })).toThrow()
  })

  it.each(['javascript:alert(1)', 'data:text/html,x', 'ftp://example.com/a', 'not a url'])('rejects a source url %s', (url) => {
    const species = { ...item, sections: [], sources: [{ label: 'x', url }] }
    expect(() => SpeciesDictionaryDetailResponse.parse({ species })).toThrow()
  })
})
