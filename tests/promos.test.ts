import { describe, it, expect } from 'vitest'
import {
  CreatePromoRequest,
  MyPromo,
  PromoDetail,
  PromoListItem,
  ReviewPromoRequest,
  UpdatePromoRequest,
  isValidSellerId,
  normalizeMalaysianPhone,
} from '../src/promos'

const valid = {
  title: 'Servis & baiki mesin',
  category: 'REPAIR',
  state: 'Selangor',
  priceSen: 3000,
  priceIsFrom: true,
  description: 'Servis mesin pancing semua jenama, siap dalam 3 hari.',
  photoUrls: ['https://cdn.example.com/catches/u1/a.jpg'],
  whatsapp: '012-345 6789',
  sellerName: 'Ali bin Abu',
  sellerIdType: 'IC',
  sellerIdNumber: '900101-14-5678',
  sellerPhone: '+60 12 345 6789',
}

describe('normalizeMalaysianPhone', () => {
  it.each([
    ['012-345 6789', '60123456789'],
    ['+60 12 345 6789', '60123456789'],
    ['60123456789', '60123456789'],
    ['011-2345 6789', '601123456789'],
    ['03-1234 5678', '60312345678'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeMalaysianPhone(input)).toBe(expected)
  })

  it.each(['', '12345', '+65 9123 4567', '0123', '012345678901234', 'abc'])('refuses %s', (input) => {
    expect(normalizeMalaysianPhone(input)).toBeNull()
  })
})

describe('isValidSellerId', () => {
  it.each([
    ['IC', '900101-14-5678', true],
    ['IC', '900101145678', true],
    ['IC', '901301145678', false], // month 13
    ['IC', '90010114567', false],
    ['SSM', '202603289653', true],
    ['SSM', '003905211-X', true],
    ['SSM', 'IP0123456-K', true],
    ['SSM', 'my business', false],
  ] as const)('%s %s -> %s', (type, value, ok) => {
    expect(isValidSellerId(type, value)).toBe(ok)
  })
})

describe('CreatePromoRequest', () => {
  it('normalises both phone numbers', () => {
    const parsed = CreatePromoRequest.parse(valid)
    expect(parsed.whatsapp).toBe('60123456789')
    expect(parsed.sellerPhone).toBe('60123456789')
  })

  it.each([
    ['no photo', { photoUrls: [] }],
    ['six photos', { photoUrls: Array(6).fill(valid.photoUrls[0]) }],
    ['free', { priceSen: 0 }],
    ['a state that is not one', { state: 'Singapore' }],
    ['a foreign number', { whatsapp: '+65 9123 4567' }],
    ['a made-up IC', { sellerIdNumber: '999999999999' }],
    ['a blank title', { title: '     ' }],
  ])('refuses %s', (_name, patch) => {
    expect(CreatePromoRequest.safeParse({ ...valid, ...patch }).success).toBe(false)
  })

  it('drops status and expiry a client tries to set', () => {
    const parsed = CreatePromoRequest.parse({ ...valid, status: 'APPROVED', expiresAt: '2030-01-01T00:00:00Z' })
    expect(parsed).not.toHaveProperty('status')
    expect(parsed).not.toHaveProperty('expiresAt')
  })
})

describe('UpdatePromoRequest', () => {
  it('may leave the id number out, but not send a bad one', () => {
    const { sellerIdNumber: _omit, ...rest } = valid
    expect(UpdatePromoRequest.safeParse(rest).success).toBe(true)
    expect(UpdatePromoRequest.safeParse({ ...rest, sellerIdNumber: '••••5678' }).success).toBe(false)
  })
})

describe('private fields', () => {
  it('never appear on the public shapes or the seller copy', () => {
    for (const shape of [PromoListItem, PromoDetail]) {
      for (const key of ['sellerIdNumber', 'sellerIdMasked', 'sellerPhone', 'reviewNote', 'viewCount']) {
        expect(Object.keys(shape.shape)).not.toContain(key)
      }
    }
    expect(Object.keys(PromoListItem.shape)).not.toContain('whatsapp')
    expect(Object.keys(MyPromo.shape)).not.toContain('sellerIdNumber')
  })
})

describe('ReviewPromoRequest', () => {
  it('needs a version to approve and a reason to refuse', () => {
    expect(ReviewPromoRequest.safeParse({ decision: 'approve' }).success).toBe(false)
    expect(ReviewPromoRequest.safeParse({ decision: 'approve', expectedUpdatedAt: '2026-12-25T00:00:00.000Z' }).success).toBe(true)
    expect(ReviewPromoRequest.safeParse({ decision: 'reject' }).success).toBe(false)
    expect(ReviewPromoRequest.safeParse({ decision: 'takedown', reason: 'Scam' }).success).toBe(true)
  })
})
