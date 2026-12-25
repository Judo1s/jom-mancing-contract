import { z } from 'zod'
import { CatchStatus } from './catch-log'
import { CatchVideoResponseFields } from './common'
import { ReportTargetKind } from './reports'

// Internal admin surface. See jom-mancing-admin's
// docs/superpowers/specs/2026-09-01-internal-admin-foundation-design.md.

// The audit log's action vocabulary. A plain String column in Postgres, an enum here —
// slices B, C and D extend this list without a database migration, while every call
// site stays type-checked.
export const AdminAction = z.enum([
  'USER_ROLE_CHANGED',
  // Slice B — listings and ownership.
  'KOLAM_CREATED',
  'KOLAM_UPDATED',
  'KOLAM_PUBLISHED',
  'KOLAM_UNPUBLISHED',
  'KOLAM_DELETED',
  'KOLAM_OWNER_LINKED',
  'KOLAM_OWNER_UNLINKED',
  'SHOP_CREATED',
  'SHOP_UPDATED',
  'SHOP_OWNER_LINKED',
  'SHOP_OWNER_UNLINKED',
  'SHOP_DEACTIVATED',
  // Written by require-kolam-owner/require-shop-owner when the guard admits someone
  // on their ADMIN role rather than on ownership. Records ACCESS, not a committed
  // change — the guard runs before the handler, so it cannot share the mutation's
  // transaction. See the spec's "Content editing" section.
  'ADMIN_ACTED_AS_OWNER',
  // Slice — tournament moderation and promotion.
  'TOURNAMENT_APPROVE',
  'TOURNAMENT_REJECT',
  'TOURNAMENT_TAKEDOWN',
  'TOURNAMENT_SET_PROMOTION',
  // Slice — catch verification. Written by the admin queue when staff decide a catch.
  // Distinct from ADMIN_ACTED_AS_OWNER, which records that a guard admitted someone on
  // their role; these two record the decision itself, inside its transaction.
  'CATCH_VERIFIED',
  'CATCH_REJECTED',
  // Slice — the public site's blog, written and published from the admin dashboard.
  'BLOG_POST_CREATED',
  'BLOG_POST_UPDATED',
  'BLOG_POST_PUBLISHED',
  'BLOG_POST_UNPUBLISHED',
  'BLOG_POST_DELETED',
  // Slice — moderation. Staff removing an angler's post, and suspending or restoring
  // an account. `before` on CATCH_DELETED keeps enough of the post to know what was
  // removed, since the row itself is gone.
  'CATCH_DELETED',
  'USER_SUSPENDED',
  'USER_UNSUSPENDED',
  // Slice — the reports queue. HIDDEN is reversible (the post is out of view, not gone),
  // which is why it is separate from CATCH_DELETED; COMMENT_DELETED, REVIEW_DELETED and
  // PROFILE_RESET are the takedowns for the other report targets. REPORT_ACTIONED and
  // REPORT_DISMISSED record the decision on the report itself, alongside the action it
  // took — a dismiss takes no action and still needs its own row.
  'CATCH_HIDDEN',
  'CATCH_UNHIDDEN',
  'COMMENT_DELETED',
  'REVIEW_DELETED',
  'PROFILE_RESET',
  'REPORT_ACTIONED',
  'REPORT_DISMISSED',
  // Staff adding a beta tester by hand from the admin dashboard, now that the public
  // /beta form is a launch waitlist. The row is what the sign-up gate checks.
  'BETA_TESTER_ADDED',
  // Staff sending a test notification to one account's phones from the admin "Test
  // push" page. Nothing in the database changes; the row records who pushed to whom.
  'PUSH_TEST_SENT',
  // Slice — the Promo tab. Staff deciding a service post, from its own queue or from a
  // report about it (a takedown).
  'PROMO_APPROVED',
  'PROMO_REJECTED',
  'PROMO_TAKEN_DOWN',
])
export type AdminAction = z.infer<typeof AdminAction>

export const AdminAssignableRole = z.enum(['ANGLER', 'KOLAM_OWNER', 'SHOP_OWNER', 'ADMIN'])
export type AdminAssignableRole = z.infer<typeof AdminAssignableRole>

// PATCH /api/admin/users/:id/role
// `reason` is required: it is the field the audit log exists to carry.
export const AdminRoleUpdateRequest = z.object({
  role: AdminAssignableRole,
  reason: z.string().trim().min(1),
})
export type AdminRoleUpdateRequest = z.infer<typeof AdminRoleUpdateRequest>

// GET /api/admin/users
export const AdminUserListItem = z.object({
  id: z.string(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  role: AdminAssignableRole,
  image: z.string().nullable(),
  createdAt: z.string(), // ISO datetime
  // Set while the account is suspended: it cannot sign in and every token it holds
  // is rejected. Null for an account in good standing.
  suspendedAt: z.string().nullable(), // ISO datetime
})
export type AdminUserListItem = z.infer<typeof AdminUserListItem>

export const AdminUserListResponse = z.object({
  items: z.array(AdminUserListItem),
  nextCursor: z.string().nullable(),
})
export type AdminUserListResponse = z.infer<typeof AdminUserListResponse>

// GET /api/admin/users/:id
export const AdminUserDetail = AdminUserListItem.extend({
  bio: z.string().nullable(),
  state: z.string().nullable(),
  ownedKolam: z.array(z.object({ id: z.string(), name: z.string() })),
  subscriptions: z.array(
    z.object({
      plan: z.string(),
      status: z.string(),
      currentPeriodEnd: z.string(), // ISO datetime
    }),
  ),
  // Why the account was suspended, as the admin wrote it. Null when not suspended.
  suspendedReason: z.string().nullable(),
  recentCatches: z.array(
    z.object({
      id: z.string(),
      // Enough of the post for staff to recognise it before deleting it.
      title: z.string().nullable(),
      photoUrl: z.string().nullable(),
      published: z.boolean(),
      speciesName: z.string().nullable(),
      caughtAt: z.string(), // ISO datetime
      status: CatchStatus,
    }),
  ),
})
export type AdminUserDetail = z.infer<typeof AdminUserDetail>

// PATCH /api/admin/users/:id/suspension
// `suspended: true` suspends, `false` lifts it. The reason is required both ways: it
// is what the audit log exists to carry.
export const AdminSuspensionRequest = z.object({
  suspended: z.boolean(),
  reason: z.string().trim().min(1),
})
export type AdminSuspensionRequest = z.infer<typeof AdminSuspensionRequest>

// DELETE /api/admin/catches/:id takes AdminDeleteRequest (a reason only), defined
// further down with the other delete bodies.

// GET /api/admin/audit-log
export const AdminAuditLogEntry = z.object({
  id: z.string(),
  actorId: z.string(),
  actorEmail: z.string().nullable(),
  // Deliberately a plain string, not AdminAction: this log is append-only and its
  // rows outlive the vocabulary that wrote them. A strict enum here would make rows
  // written by an older action set unparseable. The enum is enforced on the write
  // side instead (see the audit helper's AuditEntry).
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  reason: z.string().nullable(),
  createdAt: z.string(), // ISO datetime
})
export type AdminAuditLogEntry = z.infer<typeof AdminAuditLogEntry>

export const AdminAuditLogResponse = z.object({
  items: z.array(AdminAuditLogEntry),
  nextCursor: z.string().nullable(),
})
export type AdminAuditLogResponse = z.infer<typeof AdminAuditLogResponse>

// --- Slice B: listings and ownership -----------------------------------------

const Reason = z.string().trim().min(1)

// Malaysia sits well inside these bounds; the wide range is a typo guard, not a
// geofence — a transposed digit puts a pond in the sea, and the map has no undo.
const Latitude = z.number().min(-90).max(90)
const Longitude = z.number().min(-180).max(180)

// PATCH /api/admin/kolam/:id/owner and /api/admin/shops/:id/owner
// `userId: null` means unlink. For kolam that also re-resolves stranded catches.
export const AdminOwnerLinkRequest = z.object({
  userId: z.string().min(1).nullable(),
  reason: Reason,
})
export type AdminOwnerLinkRequest = z.infer<typeof AdminOwnerLinkRequest>

// PATCH /api/admin/kolam/:id/publish
export const AdminPublishRequest = z.object({
  isPublished: z.boolean(),
  reason: Reason,
})
export type AdminPublishRequest = z.infer<typeof AdminPublishRequest>

// POST /api/admin/kolam — writes Spot and Kolam together; see the spec.
export const AdminKolamCreateRequest = z.object({
  name: z.string().trim().min(1),
  latitude: Latitude,
  longitude: Longitude,
  state: z.string().trim().min(1).nullable().optional(),
  address: z.string().trim().min(1).nullable().optional(),
  phone: z.string().trim().min(1).nullable().optional(),
  whatsapp: z.string().trim().min(1).nullable().optional(),
  category: z.string().trim().min(1).nullable().optional(),
  website: z.string().url().nullable().optional(),
  googleMapsUrl: z.string().url().nullable().optional(),
  reason: Reason,
})
export type AdminKolamCreateRequest = z.infer<typeof AdminKolamCreateRequest>

// PATCH /api/admin/kolam/:id — every field optional; absent means "leave alone".
export const AdminKolamUpdateRequest = AdminKolamCreateRequest.partial().extend({ reason: Reason })
export type AdminKolamUpdateRequest = z.infer<typeof AdminKolamUpdateRequest>

export const AdminKolamListItem = z.object({
  id: z.string(),
  spotId: z.string(),
  name: z.string(),
  state: z.string().nullable(),
  isPublished: z.boolean(),
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  pricingCount: z.number().int(),
  photoCount: z.number().int(),
  hoursCount: z.number().int(),
  createdAt: z.string(), // ISO datetime
})
export type AdminKolamListItem = z.infer<typeof AdminKolamListItem>

export const AdminKolamListResponse = z.object({
  items: z.array(AdminKolamListItem),
  nextCursor: z.string().nullable(),
})
export type AdminKolamListResponse = z.infer<typeof AdminKolamListResponse>

export const AdminKolamDetail = AdminKolamListItem.extend({
  latitude: z.number(),
  longitude: z.number(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  category: z.string().nullable(),
  website: z.string().nullable(),
  googleMapsUrl: z.string().nullable(),
  ownerEmail: z.string().nullable(),
  catchCount: z.number().int(),
  reviewCount: z.number().int(),
  pendingCatchCount: z.number().int(),
  // Precomputed so the UI states the delete rule instead of re-deriving it.
  canDelete: z.boolean(),
  deleteBlockedReason: z.string().nullable(),
})
export type AdminKolamDetail = z.infer<typeof AdminKolamDetail>

// GET /api/admin/summary — the triage landing page.
export const AdminSummary = z.object({
  kolamTotal: z.number().int(),
  kolamMissingPricing: z.number().int(),
  kolamMissingOwner: z.number().int(),
  kolamMissingHours: z.number().int(),
  kolamMissingPhotos: z.number().int(),
  kolamUnpublished: z.number().int(),
  shopTotal: z.number().int(),
  shopMissingOwner: z.number().int(),
  // How many catches are waiting on a staff decision. Near-zero while
  // AUTO_VERIFY_UNOWNED_KOLAM is true — only owner-registered kolam queue up.
  pendingCatches: z.number().int(),
})
export type AdminSummary = z.infer<typeof AdminSummary>

// GET /api/admin/places/resolve?url=… — a lookup, never a write.
export const AdminPlacesResolveResponse = z.object({
  latitude: z.number(),
  longitude: z.number(),
  name: z.string().nullable(),
  address: z.string().nullable(),
})
export type AdminPlacesResolveResponse = z.infer<typeof AdminPlacesResolveResponse>

// DELETE bodies carry only the reason. A separate schema rather than reusing the
// update one, so a stray `name` in a delete request is a 400 rather than ignored.
export const AdminDeleteRequest = z.object({ reason: Reason })
export type AdminDeleteRequest = z.infer<typeof AdminDeleteRequest>

// --- Shops -------------------------------------------------------------------

export const AdminShopCreateRequest = z.object({
  name: z.string().trim().min(1),
  address: z.string().trim().min(1),
  latitude: Latitude,
  longitude: Longitude,
  hours: z.string().trim().min(1),
  phone: z.string().trim().min(1).nullable().optional(),
  category: z.string().trim().min(1).nullable().optional(),
  website: z.string().url().nullable().optional(),
  googleMapsUrl: z.string().url().nullable().optional(),
  reason: Reason,
})
export type AdminShopCreateRequest = z.infer<typeof AdminShopCreateRequest>

export const AdminShopUpdateRequest = AdminShopCreateRequest.partial().extend({
  isActive: z.boolean().optional(),
  reason: Reason,
})
export type AdminShopUpdateRequest = z.infer<typeof AdminShopUpdateRequest>

export const AdminShopListItem = z.object({
  id: z.string(),
  name: z.string(),
  address: z.string(),
  isActive: z.boolean(),
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  itemCount: z.number().int(),
  createdAt: z.string(), // ISO datetime
})
export type AdminShopListItem = z.infer<typeof AdminShopListItem>

export const AdminShopListResponse = z.object({
  items: z.array(AdminShopListItem),
  nextCursor: z.string().nullable(),
})
export type AdminShopListResponse = z.infer<typeof AdminShopListResponse>

export const AdminShopDetail = AdminShopListItem.extend({
  latitude: z.number(),
  longitude: z.number(),
  hours: z.string(),
  phone: z.string().nullable(),
  category: z.string().nullable(),
  website: z.string().nullable(),
  googleMapsUrl: z.string().nullable(),
  ownerEmail: z.string().nullable(),
})
export type AdminShopDetail = z.infer<typeof AdminShopDetail>

// GET /api/admin/map — every kolam and shop that can be put on a map, in one payload.
//
// Deliberately not the public MapPinsResponse: that one filters to
// `spot.isPublished` and carries no shops, because it answers "what can an angler
// see". This one answers "where is everything staff own", so drafts are included and
// flagged, and the gap counts ride along so the map can filter on the same criteria
// the Overview cards use without a second round trip.
//
// No cursor. Demo scale (~130 kolam, a handful of shops) — same reasoning as the
// unpaginated /api/map. A viewport bounding box is the change to make if that stops
// being true, not a cursor, because a map cannot render half a page.
export const AdminMapKolamPin = z.object({
  id: z.string(),
  spotId: z.string(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  state: z.string().nullable(),
  isPublished: z.boolean(),
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  pricingCount: z.number().int(),
  photoCount: z.number().int(),
  hoursCount: z.number().int(),
})
export type AdminMapKolamPin = z.infer<typeof AdminMapKolamPin>

export const AdminMapShopPin = z.object({
  id: z.string(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  address: z.string(),
  isActive: z.boolean(),
  ownerId: z.string().nullable(),
  ownerName: z.string().nullable(),
  itemCount: z.number().int(),
})
export type AdminMapShopPin = z.infer<typeof AdminMapShopPin>

// `*WithoutCoordinates` are counts, not lists: a row with no usable latitude/longitude
// cannot be drawn, and dropping it silently would leave the map quietly disagreeing
// with the Listings count. The map states the shortfall instead.
export const AdminMapResponse = z.object({
  kolam: z.array(AdminMapKolamPin),
  shops: z.array(AdminMapShopPin),
  kolamWithoutCoordinates: z.number().int(),
  shopsWithoutCoordinates: z.number().int(),
})
export type AdminMapResponse = z.infer<typeof AdminMapResponse>

// GET /api/admin/catches — the cross-kolam verification queue.
//
// PendingCatchItem (kolam.ts) is the owner's view of the same row. An owner already
// knows which pond they run; staff are looking at every pond at once, so the kolam's
// identity has to travel with each row. Declared separately rather than extending that
// schema: the two projections answer to different endpoints and should be free to drift.
export const AdminPendingCatchItem = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string().nullable(),
  userImage: z.string().nullable(),
  title: z.string().nullable(),
  speciesName: z.string().nullable(),
  // Extra fish on the same catch; the weight/length belong to `speciesName`. Empty when
  // there are none. Parsing defaults it to [], but the app casts responses instead of
  // parsing them, so against a server that predates the field it can be undefined at
  // runtime: read it with `?? []`.
  otherSpeciesNames: z.array(z.string()).default([]),
  // The only evidence staff have for a catch they did not weigh — same reasoning as
  // PendingCatchItem's own note.
  photoUrls: z.array(z.string()),
  ...CatchVideoResponseFields,
  weightGrams: z.number().int().nullable(),
  lengthMm: z.number().int().nullable(),
  caughtAt: z.string(), // ISO datetime
  kolamId: z.string(),
  kolamName: z.string(),
})
export type AdminPendingCatchItem = z.infer<typeof AdminPendingCatchItem>

export const AdminPendingCatchesResponse = z.object({
  catches: z.array(AdminPendingCatchItem),
  nextCursor: z.string().nullable(),
})
export type AdminPendingCatchesResponse = z.infer<typeof AdminPendingCatchesResponse>

// --- Slice: reports queue ----------------------------------------------------

// GET /api/admin/reports?status=OPEN|ACTIONED|DISMISSED|ALL, GET /api/admin/reports/:id
// and POST /api/admin/reports/:id/resolve — the staff side of POST /api/reports
// (reports.ts). The old server-side AdminReportItem in lib/admin-reports.ts, and the
// admin dashboard's hand-mirrored copy of it, are what this replaces.

export const AdminReportStatus = z.enum(['OPEN', 'ACTIONED', 'DISMISSED'])
export type AdminReportStatus = z.infer<typeof AdminReportStatus>

// What a resolved report records it did, in Report.actionsTaken. The report's own
// decision (actioned vs dismissed) is `status`, not an entry here: a dismiss takes no
// action, so its list is empty.
export const AdminReportActionTaken = z.enum([
  // catch/comment/review content removed for good (its snapshot stays on the report).
  'CONTENT_DELETED',
  // catch taken out of view but left restorable.
  'CONTENT_HIDDEN',
  // a kolam review deleted.
  'REVIEW_DELETED',
  // a reported profile's bio, avatar, display name and username reset to safe defaults.
  'PROFILE_RESET',
  // the reported account suspended as well.
  'USER_SUSPENDED',
])
export type AdminReportActionTaken = z.infer<typeof AdminReportActionTaken>

// The snapshot of a reported kolam review, copied when the report was filed. Null on
// every report whose targetKind is not 'review'.
export const AdminReportReviewSnapshot = z.object({
  reviewId: z.string(),
  // Review.comment — the review's own words. Null when the angler left only a rating.
  text: z.string().nullable(),
  // 1-5, as submitted.
  rating: z.number().int().min(1).max(5),
  kolamId: z.string(),
  // Who wrote the review, as they were when reported.
  authorId: z.string(),
  authorUsername: z.string().nullable(),
})
export type AdminReportReviewSnapshot = z.infer<typeof AdminReportReviewSnapshot>

// The snapshot of a reported profile — the four public fields a report can be about,
// copied when the report was filed, so staff can see what was there before a reset.
// Null on every report whose targetKind is not 'profile'.
export const AdminReportProfileSnapshot = z.object({
  userId: z.string(),
  username: z.string().nullable(),
  // User.name — the free-text display name, which is what shows on a post.
  displayName: z.string().nullable(),
  bio: z.string().nullable(),
  // User.image.
  avatarUrl: z.string().nullable(),
})
export type AdminReportProfileSnapshot = z.infer<typeof AdminReportProfileSnapshot>

export const AdminReportItem = z.object({
  id: z.string(),
  status: AdminReportStatus,
  // The code, plus ": " and the reporter's own words when they typed details, e.g.
  // "illegal_fishing: netting at the weir". A plain string rather than ReportReason:
  // rows written before the details were appended, and any future code, must still
  // parse. Split on the first ": " to get the code back.
  reason: z.string(),
  // When the report came in.
  createdAt: z.string(), // ISO datetime
  targetKind: ReportTargetKind,
  // Exactly one of these five is set, matching targetKind. The ids as filed, kept on
  // the report even after the target is deleted.
  targetCatchId: z.string().nullable(),
  targetCommentId: z.string().nullable(),
  targetReviewId: z.string().nullable(),
  // Optional so a response from a server without promo posts still parses.
  targetPromoId: z.string().nullable().optional(),
  // The account whose profile was reported — the same id as reportedUser.id. Null
  // unless targetKind is 'profile'.
  targetUserId: z.string().nullable(),
  // The reported text (post title + note, or the comment) and media, as they were.
  contentText: z.string().nullable(),
  contentMedia: z.array(z.string()),
  // The extra snapshots the newer targets need; null for catch and comment reports,
  // whose content is contentText/contentMedia above. Never both set.
  reviewSnapshot: AdminReportReviewSnapshot.nullable(),
  profileSnapshot: AdminReportProfileSnapshot.nullable(),
  // Live state of the reported content now. `exists` false means it is already gone
  // (deleted by its owner, or by an earlier decision); `hidden`/`published` describe a
  // catch and are false/null for the other kinds.
  content: z.object({
    exists: z.boolean(),
    hidden: z.boolean(),
    published: z.boolean().nullable(),
  }),
  reporter: z.object({
    id: z.string().nullable(),
    email: z.string().nullable(),
  }),
  reportedUser: z.object({
    id: z.string().nullable(),
    email: z.string().nullable(),
    name: z.string().nullable(),
    username: z.string().nullable(),
    // Sign-up time, from the live account or the snapshot if it is gone.
    signedUpAt: z.string().nullable(), // ISO datetime
    // False once the account has been deleted (its record is in DeletedAccount).
    exists: z.boolean(),
    suspendedAt: z.string().nullable(), // ISO datetime
    // Every report ever filed about this account, this one included.
    reportCount: z.number().int(),
  }),
  // Other reports still open about the same target, resolved with this one.
  otherOpenReports: z.number().int(),
  resolution: z
    .object({
      resolvedAt: z.string(), // ISO datetime
      resolvedById: z.string().nullable(),
      resolvedByEmail: z.string().nullable(),
      actionsTaken: z.array(AdminReportActionTaken),
      note: z.string().nullable(),
    })
    .nullable(),
})
export type AdminReportItem = z.infer<typeof AdminReportItem>

export const AdminReportListResponse = z.object({
  items: z.array(AdminReportItem),
  nextCursor: z.string().nullable(),
  // OPEN reports in the whole queue, so the tab badge does not need a second call.
  openCount: z.number().int(),
})
export type AdminReportListResponse = z.infer<typeof AdminReportListResponse>

// POST /api/admin/reports/:id/resolve — the takedown step.
//
// Same shape as before for catch and comment reports (`content`, `suspendUser`, `note`),
// with the two new kinds folded into `content` rather than bolted on as extra booleans:
//   'none'   leave the content alone (with suspendUser false, this dismisses the report)
//   'hide'   catch only — out of view, restorable
//   'delete' catch, comment or review — gone for good; a promo post is taken down (out of
//            view for good, its seller record kept)
//   'reset'  profile only — bio, avatar, display name and username reset to safe
//            defaults, so the account survives but its public face does not
// `suspendUser` applies to every kind, including a profile report.
export const AdminReportContentAction = z.enum(['none', 'hide', 'delete', 'reset'])
export type AdminReportContentAction = z.infer<typeof AdminReportContentAction>

export const AdminReportResolveRequest = z.object({
  content: AdminReportContentAction.default('none'),
  suspendUser: z.boolean().default(false),
  // Why, required: it is recorded on the report and in the audit log.
  note: z.string().trim().min(1).max(1000),
})
export type AdminReportResolveRequest = z.infer<typeof AdminReportResolveRequest>

export const AdminReportResolveResponse = z.object({
  ok: z.literal(true),
  // 'DISMISSED' when nothing was done (content 'none', no suspension), 'ACTIONED'
  // otherwise.
  status: z.enum(['ACTIONED', 'DISMISSED']),
  actionsTaken: z.array(AdminReportActionTaken),
  // This report plus the other open reports about the same target that were closed
  // with it; never less than 1.
  resolvedReports: z.number().int().min(1),
})
export type AdminReportResolveResponse = z.infer<typeof AdminReportResolveResponse>
