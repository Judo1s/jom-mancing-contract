import { z } from 'zod'
import { MalaysianState, SenAmount } from './common'

// Promo posts — an angler or a small business advertising a fishing service (rod repair,
// guiding, boat rental...) on the app's Promo tab. Staff approve every post before it is
// public, it stays up for PROMO_DURATION_DAYS, and buyers contact the seller on WhatsApp.
// No order, booking or payment between buyer and seller happens in the app.
//
// Three shapes on purpose, so a private field cannot reach the public one by extension:
//   PromoListItem / PromoDetail  what every angler sees
//   MyPromo                      the seller's own post: status, review note, reach
//   AdminPromo                   staff only: the seller's identity number

export const PROMO_DURATION_DAYS = 30
// A post can be renewed once it is this close to its end date, or any time after it.
export const PROMO_RENEW_WINDOW_DAYS = 7
// When the server reminds the seller that a post is about to end.
export const PROMO_REMINDER_DAYS = 3
export const MAX_PROMO_PHOTOS = 5
// Posts one account can hold at once, whatever their status. Deleting one frees a slot.
export const MAX_PROMOS_PER_USER = 3

export const PromoCategory = z.enum([
  'REPAIR', // rod and reel repair or servicing
  'GUIDE', // fishing guide or trip
  'BOAT', // boat rental
  'CUSTOM_TACKLE', // custom rods, handmade lures
  'CLASS', // fishing lessons
  'OTHER', // another fishing service
])
export type PromoCategory = z.infer<typeof PromoCategory>

// "Expired" is not a status: it is APPROVED with an expiresAt in the past, because
// nothing writes a row at the moment a date passes.
export const PromoStatus = z.enum([
  'PENDING', // waiting for staff
  'APPROVED', // public until expiresAt
  'REJECTED', // the seller can fix it and send it again
  'TAKEN_DOWN', // removed by staff after it was public; cannot be edited or renewed
])
export type PromoStatus = z.infer<typeof PromoStatus>

export const SellerIdType = z.enum(['IC', 'SSM'])
export type SellerIdType = z.infer<typeof SellerIdType>

// Any common way of writing a Malaysian number ("012-345 6789", "+60 12 345 6789") to
// the bare international digits wa.me needs ("60123456789"), or null when it is not one.
export function normalizeMalaysianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '')
  const national = digits.startsWith('60') ? digits.slice(2) : digits.startsWith('0') ? digits.slice(1) : null
  if (national === null) return null
  return /^1\d{8,9}$/.test(national) || /^[3-9]\d{7,8}$/.test(national) ? `60${national}` : null
}

const MalaysianPhone = z
  .string()
  .trim()
  .max(30)
  .transform((value, ctx) => {
    const phone = normalizeMalaysianPhone(value)
    if (phone === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a Malaysian phone number, e.g. 012-345 6789.' })
      return z.NEVER
    }
    return phone
  })

// A MyKad number is twelve digits opening with a birth date; an SSM number is either the
// twelve-digit new format or the old one with its letter ("003905211-X", "IP0123456-K").
export function isValidSellerId(type: SellerIdType, value: string): boolean {
  if (type === 'IC') {
    const digits = value.replace(/[\s-]/g, '')
    if (!/^\d{12}$/.test(digits)) return false
    const month = Number(digits.slice(2, 4))
    const day = Number(digits.slice(4, 6))
    return month >= 1 && month <= 12 && day >= 1 && day <= 31
  }
  return /^[A-Za-z]{0,3}\d{5,12}(-?[A-Za-z])?$/.test(value.replace(/\s/g, ''))
}

const PromoFields = {
  title: z.string().trim().min(5).max(80),
  category: PromoCategory,
  state: MalaysianState,
  // What the buyer pays, in sen. priceIsFrom shows it as "from RM30".
  priceSen: SenAmount.min(100).max(10_000_000),
  priceIsFrom: z.boolean(),
  description: z.string().trim().min(20).max(1500),
  photoUrls: z.array(z.string().url()).min(1).max(MAX_PROMO_PHOTOS),
  whatsapp: MalaysianPhone,
  // The person's or business's registered name. Shown on the post.
  sellerName: z.string().trim().min(3).max(100),
  sellerIdType: SellerIdType,
  sellerPhone: MalaysianPhone,
}

const SELLER_ID_ERROR = 'Enter a valid IC or SSM number.'

// POST /api/promos
export const CreatePromoRequest = z
  .object({ ...PromoFields, sellerIdNumber: z.string().trim().min(6).max(20) })
  .refine((p) => isValidSellerId(p.sellerIdType, p.sellerIdNumber), {
    message: SELLER_ID_ERROR,
    path: ['sellerIdNumber'],
  })
export type CreatePromoRequest = z.infer<typeof CreatePromoRequest>

// PATCH /api/promos/:id — the whole form again. The seller's own copy of the post only
// carries a masked id number, so leaving sellerIdNumber out keeps the stored one. Any
// edit sends the post back to staff.
export const UpdatePromoRequest = z
  .object({ ...PromoFields, sellerIdNumber: z.string().trim().min(6).max(20).optional() })
  .refine((p) => p.sellerIdNumber === undefined || isValidSellerId(p.sellerIdType, p.sellerIdNumber), {
    message: SELLER_ID_ERROR,
    path: ['sellerIdNumber'],
  })
export type UpdatePromoRequest = z.infer<typeof UpdatePromoRequest>

// GET /api/promos
export const PromoListQuery = z.object({
  q: z.string().trim().min(1).max(80).optional(),
  category: PromoCategory.optional(),
  state: MalaysianState.optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
export type PromoListQuery = z.infer<typeof PromoListQuery>

export const PromoListItem = z.object({
  id: z.string(),
  title: z.string(),
  category: PromoCategory,
  state: z.string(),
  priceSen: z.number().int(),
  priceIsFrom: z.boolean(),
  photoUrl: z.string().nullable(),
  sellerName: z.string(),
})
export type PromoListItem = z.infer<typeof PromoListItem>

export const PromoListResponse = z.object({
  promos: z.array(PromoListItem),
  nextCursor: z.string().nullable(),
})
export type PromoListResponse = z.infer<typeof PromoListResponse>

// GET /api/promos/:id. The WhatsApp number is only here, never in the list.
export const PromoDetail = PromoListItem.extend({
  description: z.string(),
  photoUrls: z.array(z.string()),
  whatsapp: z.string(),
  // Lets the app hide Report on your own post, and open the seller's profile.
  sellerUserId: z.string(),
  sellerUsername: z.string().nullable(),
})
export type PromoDetail = z.infer<typeof PromoDetail>

export const PromoDetailResponse = z.object({ promo: PromoDetail })
export type PromoDetailResponse = z.infer<typeof PromoDetailResponse>

// GET /api/promos/mine, and what every write on your own post answers with.
export const MyPromo = z.object({
  id: z.string(),
  title: z.string(),
  category: PromoCategory,
  state: z.string(),
  priceSen: z.number().int(),
  priceIsFrom: z.boolean(),
  description: z.string(),
  photoUrls: z.array(z.string()),
  whatsapp: z.string(),
  sellerName: z.string(),
  sellerIdType: SellerIdType,
  // All but the last four characters hidden. The full number never leaves the server
  // except to staff.
  sellerIdMasked: z.string(),
  sellerPhone: z.string(),
  status: PromoStatus,
  // Why staff rejected it or took it down.
  reviewNote: z.string().nullable(),
  expiresAt: z.string().nullable(), // ISO datetime; null until first approved
  canRenew: z.boolean(),
  // Different people, not taps: someone opening the post five times is one view.
  viewCount: z.number().int(),
  whatsappCount: z.number().int(),
  createdAt: z.string(), // ISO datetime
})
export type MyPromo = z.infer<typeof MyPromo>

export const MyPromoResponse = z.object({ promo: MyPromo })
export type MyPromoResponse = z.infer<typeof MyPromoResponse>

export const MyPromosResponse = z.object({ promos: z.array(MyPromo) })
export type MyPromosResponse = z.infer<typeof MyPromosResponse>

// GET /api/admin/promos?status=PENDING|APPROVED|REJECTED|TAKEN_DOWN and /:id
export const AdminPromo = MyPromo.omit({ sellerIdMasked: true, canRenew: true }).extend({
  sellerIdNumber: z.string(),
  // Null once the seller deleted their account; the record itself is kept.
  user: z
    .object({ id: z.string(), email: z.string().nullable(), username: z.string().nullable(), suspendedAt: z.string().nullable() })
    .nullable(),
  // Set when the seller deleted the post or their account.
  deletedAt: z.string().nullable(),
  reviewedAt: z.string().nullable(),
  // Echoed back by an approval, so it names the version staff actually read.
  updatedAt: z.string(),
})
export type AdminPromo = z.infer<typeof AdminPromo>

export const AdminPromoListResponse = z.object({
  promos: z.array(AdminPromo),
  nextCursor: z.string().nullable(),
})
export type AdminPromoListResponse = z.infer<typeof AdminPromoListResponse>

export const AdminPromoResponse = z.object({ promo: AdminPromo })
export type AdminPromoResponse = z.infer<typeof AdminPromoResponse>

// POST /api/admin/promos/:id/review
export const ReviewPromoRequest = z
  .object({
    decision: z.enum(['approve', 'reject', 'takedown']),
    reason: z.string().trim().min(3).max(500).optional(),
    expectedUpdatedAt: z.string().datetime().optional(),
  })
  .refine((r) => r.decision !== 'approve' || r.expectedUpdatedAt !== undefined, {
    message: 'Approval must say which version of the post was reviewed.',
    path: ['expectedUpdatedAt'],
  })
  .refine((r) => r.decision === 'approve' || r.reason !== undefined, {
    message: 'A reason is required for this decision.',
    path: ['reason'],
  })
export type ReviewPromoRequest = z.infer<typeof ReviewPromoRequest>
