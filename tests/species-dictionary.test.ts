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
