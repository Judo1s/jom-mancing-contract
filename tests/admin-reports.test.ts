import { describe, it, expect } from 'vitest'
import {
  AdminAction,
  AdminReportActionTaken,
  AdminReportContentAction,
  AdminReportItem,
  AdminReportListResponse,
  AdminReportProfileSnapshot,
  AdminReportResolveRequest,
  AdminReportResolveResponse,
  AdminReportReviewSnapshot,
  AdminReportStatus,
} from '../src/admin'

const reporter = { id: 'u-reporter', email: 'reporter@example.com' }
const reportedUser = {
  id: 'u-target',
  email: 'target@example.com',
  name: 'Ali',
  username: 'ali',
  signedUpAt: '2026-01-01T00:00:00.000Z',
  exists: true,
  suspendedAt: null,
  reportCount: 1,
}

/** A catch report — the shape the queue already carries today. */
const catchReport = {
  id: 'rep-1',
  status: 'OPEN' as const,
  reason: 'spam: repeated adverts',
  createdAt: '2026-12-08T01:00:00.000Z',
  targetKind: 'catch' as const,
  targetCatchId: 'c-1',
  targetCommentId: null,
  targetReviewId: null,
  targetUserId: null,
  contentText: 'Big one',
  contentMedia: ['https://cdn.example.com/1.jpg'],
  reviewSnapshot: null,
  profileSnapshot: null,
  content: { exists: true, hidden: false, published: true },
  reporter,
  reportedUser,
  otherOpenReports: 0,
  resolution: null,
}

const reviewSnapshot = {
  reviewId: 'rev-1',
  text: 'Kolam busuk, ikan tak ada',
  rating: 1,
  kolamId: 'k-1',
  authorId: 'u-target',
  authorUsername: 'ali',
}

const profileSnapshot = {
  userId: 'u-target',
  username: 'ali',
  displayName: 'Ali',
  bio: 'Cast net king',
  avatarUrl: 'https://cdn.example.com/a.jpg',
}

describe('AdminReportStatus', () => {
  it('is the three states the queue filters on', () => {
    expect(AdminReportStatus.options).toEqual(['OPEN', 'ACTIONED', 'DISMISSED'])
  })
})

describe('AdminReportItem', () => {
  it('parses a catch report unchanged from today (no snapshots)', () => {
    const parsed = AdminReportItem.parse(catchReport)
    expect(parsed.targetKind).toBe('catch')
    expect(parsed.reviewSnapshot).toBeNull()
    expect(parsed.profileSnapshot).toBeNull()
  })

  it('parses a comment report', () => {
    const parsed = AdminReportItem.parse({
      ...catchReport,
      targetKind: 'comment',
      targetCatchId: null,
      targetCommentId: 'cm-1',
    })
    expect(parsed.targetCommentId).toBe('cm-1')
  })

  it('parses a review report with its snapshot', () => {
    const parsed = AdminReportItem.parse({
      ...catchReport,
      targetKind: 'review',
      targetCatchId: null,
      targetReviewId: 'rev-1',
      contentText: reviewSnapshot.text,
      contentMedia: [],
      reviewSnapshot,
    })
    expect(parsed.targetReviewId).toBe('rev-1')
    expect(parsed.reviewSnapshot?.rating).toBe(1)
    expect(parsed.reviewSnapshot?.kolamId).toBe('k-1')
    expect(parsed.reviewSnapshot?.authorUsername).toBe('ali')
  })

  it('parses a profile report with its snapshot', () => {
    const parsed = AdminReportItem.parse({
      ...catchReport,
      targetKind: 'profile',
      targetCatchId: null,
      targetUserId: 'u-target',
      contentText: null,
      contentMedia: [],
      profileSnapshot,
    })
    expect(parsed.targetUserId).toBe('u-target')
    expect(parsed.profileSnapshot?.displayName).toBe('Ali')
    expect(parsed.profileSnapshot?.avatarUrl).toBe('https://cdn.example.com/a.jpg')
  })

  it('parses a resolved report', () => {
    const parsed = AdminReportItem.parse({
      ...catchReport,
      status: 'ACTIONED',
      resolution: {
        resolvedAt: '2026-12-08T02:00:00.000Z',
        resolvedById: 'admin-1',
        resolvedByEmail: 'admin@example.com',
        actionsTaken: ['CONTENT_DELETED', 'USER_SUSPENDED'],
        note: 'Removed and suspended for a week',
      },
    })
    expect(parsed.resolution?.actionsTaken).toEqual(['CONTENT_DELETED', 'USER_SUSPENDED'])
  })

  it('rejects a targetKind outside the four', () => {
    expect(() => AdminReportItem.parse({ ...catchReport, targetKind: 'post' })).toThrow()
  })

  it('rejects an unknown action in a resolution', () => {
    expect(() =>
      AdminReportItem.parse({
        ...catchReport,
        resolution: {
          resolvedAt: '2026-12-08T02:00:00.000Z',
          resolvedById: null,
          resolvedByEmail: null,
          actionsTaken: ['CONTENT_SHREDDED'],
          note: null,
        },
      }),
    ).toThrow()
  })
})

describe('AdminReportReviewSnapshot', () => {
  it('accepts a rating-only review (no text)', () => {
    expect(AdminReportReviewSnapshot.parse({ ...reviewSnapshot, text: null }).text).toBeNull()
  })

  it('rejects a rating outside 1-5', () => {
    expect(() => AdminReportReviewSnapshot.parse({ ...reviewSnapshot, rating: 0 })).toThrow()
    expect(() => AdminReportReviewSnapshot.parse({ ...reviewSnapshot, rating: 6 })).toThrow()
  })
})

describe('AdminReportProfileSnapshot', () => {
  it('allows every field to be null except the id, as an empty profile is', () => {
    const parsed = AdminReportProfileSnapshot.parse({
      userId: 'u-1',
      username: null,
      displayName: null,
      bio: null,
      avatarUrl: null,
    })
    expect(parsed.username).toBeNull()
  })
})

describe('AdminReportListResponse', () => {
  it('carries the queue, a cursor and the open count', () => {
    const parsed = AdminReportListResponse.parse({ items: [catchReport], nextCursor: null, openCount: 3 })
    expect(parsed.openCount).toBe(3)
    expect(parsed.items).toHaveLength(1)
  })

  it('rejects a response without the open count', () => {
    expect(() => AdminReportListResponse.parse({ items: [], nextCursor: null })).toThrow()
  })
})

describe('AdminReportContentAction', () => {
  it('offers the catch/comment actions plus reset for a profile', () => {
    expect(AdminReportContentAction.options).toEqual(['none', 'hide', 'delete', 'reset'])
  })
})

describe('AdminReportResolveRequest', () => {
  it('defaults content to none and suspendUser to false, so a bare note dismisses', () => {
    const parsed = AdminReportResolveRequest.parse({ note: 'No rule broken' })
    expect(parsed.content).toBe('none')
    expect(parsed.suspendUser).toBe(false)
  })

  it('accepts deleting a review', () => {
    expect(AdminReportResolveRequest.parse({ content: 'delete', note: 'Abusive review' }).content).toBe('delete')
  })

  it('accepts resetting a profile and suspending the account', () => {
    const parsed = AdminReportResolveRequest.parse({
      content: 'reset',
      suspendUser: true,
      note: 'Illegal netting in the bio',
    })
    expect(parsed.content).toBe('reset')
    expect(parsed.suspendUser).toBe(true)
  })

  it('requires a non-blank note', () => {
    expect(() => AdminReportResolveRequest.parse({})).toThrow()
    expect(() => AdminReportResolveRequest.parse({ note: '   ' })).toThrow()
  })

  it('caps the note at 1000 characters', () => {
    expect(() => AdminReportResolveRequest.parse({ note: 'x'.repeat(1001) })).toThrow()
  })

  it('rejects an action outside the enum', () => {
    expect(() => AdminReportResolveRequest.parse({ content: 'shadowban', note: 'x' })).toThrow()
  })
})

describe('AdminReportActionTaken', () => {
  it('covers every kind of takedown the queue can record', () => {
    expect(AdminReportActionTaken.options).toEqual([
      'CONTENT_DELETED',
      'CONTENT_HIDDEN',
      'REVIEW_DELETED',
      'PROFILE_RESET',
      'USER_SUSPENDED',
    ])
  })
})

describe('AdminReportResolveResponse', () => {
  it('reports the status and how many reports were closed', () => {
    const parsed = AdminReportResolveResponse.parse({
      ok: true,
      status: 'ACTIONED',
      actionsTaken: ['REVIEW_DELETED'],
      resolvedReports: 2,
    })
    expect(parsed.resolvedReports).toBe(2)
  })
})

describe('AdminAction report vocabulary', () => {
  it('includes the review queue actions', () => {
    for (const action of [
      'CATCH_HIDDEN',
      'CATCH_UNHIDDEN',
      'COMMENT_DELETED',
      'REVIEW_DELETED',
      'PROFILE_RESET',
      'REPORT_ACTIONED',
      'REPORT_DISMISSED',
    ]) {
      expect(AdminAction.parse(action)).toBe(action)
    }
  })
})
