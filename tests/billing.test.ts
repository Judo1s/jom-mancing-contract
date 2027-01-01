import { describe, it, expect } from 'vitest'
import { BillingStatusResponse, BillingSyncRequest } from '../src/billing'

describe('BillingStatusResponse.premiumFeatures', () => {
  const base = { isPremium: false, currentPeriodEnd: null, savedSpotLimit: 3 }

  it('accepts premiumFeatures true', () => {
    expect(BillingStatusResponse.parse({ ...base, premiumFeatures: true }).premiumFeatures).toBe(true)
  })

  it('accepts premiumFeatures false', () => {
    expect(BillingStatusResponse.parse({ ...base, premiumFeatures: false }).premiumFeatures).toBe(false)
  })

  it('accepts a response missing premiumFeatures', () => {
    expect(() => BillingStatusResponse.parse(base)).not.toThrow()
  })
})

describe('BillingStatusResponse.premiumFreeUntil', () => {
  const base = { isPremium: false, premiumFeatures: true, currentPeriodEnd: null, savedSpotLimit: null }
  const ok = (premiumFreeUntil: unknown) => BillingStatusResponse.safeParse({ ...base, premiumFreeUntil }).success

  it('is a calendar day, null, or not sent', () => {
    expect(ok('2027-02-15')).toBe(true)
    expect(ok(null)).toBe(true)
    expect(BillingStatusResponse.safeParse(base).success).toBe(true)
  })

  it('is never an instant or free text', () => {
    expect(ok('2027-02-15T16:00:00.000Z')).toBe(false)
    expect(ok('15 Feb')).toBe(false)
  })
})

describe('BillingStatusResponse store fields', () => {
  const base = { isPremium: true, currentPeriodEnd: '2027-02-15T00:00:00.000Z', savedSpotLimit: null }

  it('keeps the storefront and the subscription', () => {
    const full = {
      ...base,
      storefront: { accountId: 'a3f1', appleProducts: ['premium_monthly'], googleProducts: [] },
      subscription: { store: 'APP_STORE', willRenew: false, billingIssue: false },
    }
    expect(BillingStatusResponse.parse(full)).toEqual(full)
  })

  it('accepts a server that sends neither, and one that sends both as null', () => {
    expect(BillingStatusResponse.safeParse(base).success).toBe(true)
    expect(BillingStatusResponse.safeParse({ ...base, storefront: null, subscription: null }).success).toBe(true)
  })
})

describe('BillingSyncRequest', () => {
  it('means "nothing new, nothing claimed" when empty', () => {
    expect(BillingSyncRequest.parse({})).toEqual({ purchases: [], claim: false })
  })

  it('takes Apple and Google purchases, and nothing else', () => {
    const one = (store: string, token = 't') => BillingSyncRequest.safeParse({ purchases: [{ store, token }] }).success
    expect(one('APP_STORE')).toBe(true)
    expect(one('PLAY_STORE')).toBe(true)
    expect(one('OTHER')).toBe(false)
    expect(one('APP_STORE', '')).toBe(false)
    expect(one('APP_STORE', 'x'.repeat(20_001))).toBe(false)
  })

  it('caps how many are looked up at once', () => {
    const purchases = Array.from({ length: 11 }, () => ({ store: 'APP_STORE', token: 't' }))
    expect(BillingSyncRequest.safeParse({ purchases }).success).toBe(false)
  })
})
