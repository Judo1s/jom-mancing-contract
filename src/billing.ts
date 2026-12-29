import { z } from 'zod'

// Where a Premium subscription was bought, so the app can send people to the right place
// to manage it. OTHER covers Premium given by staff.
export const PremiumStore = z.enum(['APP_STORE', 'PLAY_STORE', 'OTHER'])
export type PremiumStore = z.infer<typeof PremiumStore>

// GET /api/billing/status, and the reply of POST /api/billing/sync: the app calls sync
// right after a purchase or a restore, and the server reads the subscription from the
// store provider itself (never from the app).
export const BillingStatusResponse = z.object({
  isPremium: z.boolean(),
  // True when the user may use Premium features (Fishdex scanning, aquarium), either
  // because they pay or because the beta unlock (BETA_PREMIUM) is on. isPremium keeps
  // meaning a real paid subscription.
  premiumFeatures: z.boolean().optional(), // optional: older servers don't send it yet
  currentPeriodEnd: z.string().nullable(), // ISO datetime; null == no end date, or not Premium
  savedSpotLimit: z.number().int().nullable(), // null == unlimited (premium)
  // The public store keys the app opens the shop with. Null (or missing, from an older
  // server) means Premium is not for sale to this account, and the app shows no price.
  storefront: z
    .object({ appleKey: z.string().nullable(), googleKey: z.string().nullable() })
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
