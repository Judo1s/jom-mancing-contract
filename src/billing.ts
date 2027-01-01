import { z } from 'zod'

// Where a Premium subscription was bought, so the app can send people to the right place
// to manage it. OTHER covers Premium given by staff.
export const PremiumStore = z.enum(['APP_STORE', 'PLAY_STORE', 'OTHER'])
export type PremiumStore = z.infer<typeof PremiumStore>

// POST /api/billing/sync: the app hands over what the phone's store says was bought. A token
// is only a claim. The server asks Apple or Google itself before Premium turns on.
export const BillingSyncRequest = z.object({
  purchases: z
    .array(
      z.object({
        store: PremiumStore.exclude(['OTHER']),
        // Apple's signed transaction (JWS), or Google Play's purchase token.
        token: z.string().min(1).max(20_000),
      }),
    )
    .max(10)
    .default([]),
  // The angler tapped Buy or Restore: a purchase that belongs to another account moves here.
  // False for what the app finds by itself, which must never move anything.
  claim: z.boolean().default(false),
})
export type BillingSyncRequest = z.input<typeof BillingSyncRequest>

// GET /api/billing/status, and the reply of POST /api/billing/sync.
export const BillingStatusResponse = z.object({
  isPremium: z.boolean(),
  // True when the user may use Premium features (PLAN_LIMITS.premium in premium.ts), either
  // because they pay or because the beta unlock (BETA_PREMIUM) is on. isPremium keeps
  // meaning a real paid subscription.
  premiumFeatures: z.boolean().optional(), // optional: older servers don't send it yet
  // Set while Premium is free for everyone until a date we announced and this angler isn't
  // paying: the last free day, Malaysia time ("2027-02-15"). The app then says so on the
  // Premium features. Null or missing: there is no such date, or nothing is free.
  premiumFreeUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  currentPeriodEnd: z.string().nullable(), // ISO datetime; null == no end date, or not Premium
  savedSpotLimit: z.number().int().nullable(), // null == unlimited (premium)
  // What the app may sell to this account. Null (or missing, from an older server) means
  // Premium is not for sale to it, and the app shows no price.
  storefront: z
    .object({
      // Goes with every purchase, so the server knows whose it is even if the app is closed
      // before it can say so. A random UUID that means nothing outside our server.
      accountId: z.string(),
      // Product ids to ask each store for. Empty while that store isn't ready to sell.
      appleProducts: z.array(z.string()),
      googleProducts: z.array(z.string()),
    })
    .nullable()
    .optional(),
  // The store subscription behind isPremium. Null when there is none, and also for one
  // that ended, unless a payment problem ended it (billingIssue stays true for those).
  subscription: z
    .object({
      store: PremiumStore,
      // False once cancelled: Premium stays on until currentPeriodEnd, then stops.
      willRenew: z.boolean(),
      // The last payment failed; the angler has to fix it in the store.
      billingIssue: z.boolean(),
    })
    .nullable()
    .optional(),
})
export type BillingStatusResponse = z.infer<typeof BillingStatusResponse>
