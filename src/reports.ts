import { z } from 'zod'

// Reports — an angler flagging a post, a comment, a kolam review or another angler's
// profile as objectionable (Apple 1.2 / Play UGC). The report row is kept as the
// takedown record: it carries a snapshot of what was reported, because the post or the
// account may be gone by the time anyone asks.
//
// The staff side of the same rows (the /api/admin/reports queue and its resolve body)
// lives in admin.ts, which imports ReportTargetKind from here.

// Why a report was filed. `illegal_fishing` is a legal question rather than an
// unpleasantness one: a catch or profile that shows or promotes a protected species, an
// undersized or out-of-season catch, electro-fishing, poisoning or netting a public
// water. It gets its own code so those reports can be triaged first (and answered with
// the state fisheries rules, not just a takedown).
export const ReportReason = z.enum([
  'spam',
  'harassment',
  'hate',
  'nudity',
  'violence',
  'false_info',
  'illegal_fishing',
  'other',
])
export type ReportReason = z.infer<typeof ReportReason>

// What a report points at. Not sent by the app: the server derives it from which target
// id the request carried, and records it on the report row as `targetKind`.
//   catch   — a post (catch-log entry)
//   comment — a comment on a post
//   review  — a kolam review (rating + comment)
//   profile — the angler's own profile: username, display name, bio, avatar
//   promo   — a service advertised on the Promo tab
export const ReportTargetKind = z.enum(['catch', 'comment', 'review', 'profile', 'promo'])
export type ReportTargetKind = z.infer<typeof ReportTargetKind>

// POST /api/reports
//
// Exactly one target: a report is about one thing, so the queue can close every open
// report about that one thing with a single decision. `reportedUserId` here names the
// profile being reported — the same account the report records as its reported user.
// The existing catch/comment fields keep their names and meanings unchanged.
export const ReportRequest = z
  .object({
    catchId: z.string().min(1).optional(),
    commentId: z.string().min(1).optional(),
    reviewId: z.string().min(1).optional(),
    promoId: z.string().min(1).optional(),
    reportedUserId: z.string().min(1).optional(),
    reason: ReportReason,
    details: z.string().trim().max(500).optional(),
  })
  .refine(
    (body) =>
      [body.catchId, body.commentId, body.reviewId, body.promoId, body.reportedUserId].filter(Boolean).length === 1,
    { message: 'Report exactly one of catchId, commentId, reviewId, promoId or reportedUserId' },
  )
export type ReportRequest = z.infer<typeof ReportRequest>

// The fields that carry a report target, in the order the server checks them. Exported
// so the server's target-kind derivation and the app's own tests read the same list.
export const REPORT_TARGET_FIELDS = ['catchId', 'commentId', 'reviewId', 'promoId', 'reportedUserId'] as const
