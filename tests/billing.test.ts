import { describe, it, expect } from 'vitest'
import { BillingStatusResponse } from '../src/billing'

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

describe('BillingStatusResponse store fields', () => {
  const base = { isPremium: true, currentPeriodEnd: '2027-02-15T00:00:00.000Z', savedSpotLimit: null }

  it('keeps the storefront keys and the subscription', () => {
    const full = {
      ...base,
      storefront: { appleKey: 'appl_x', googleKey: null },
      subscription: { store: 'APP_STORE', willRenew: false, billingIssue: false },
    }
    expect(BillingStatusResponse.parse(full)).toEqual(full)
  })

  it('accepts a server that sends neither, and one that sends both as null', () => {
    expect(BillingStatusResponse.safeParse(base).success).toBe(true)
    expect(BillingStatusResponse.safeParse({ ...base, storefront: null, subscription: null }).success).toBe(true)
  })
})
