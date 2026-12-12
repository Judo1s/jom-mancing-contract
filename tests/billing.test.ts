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
