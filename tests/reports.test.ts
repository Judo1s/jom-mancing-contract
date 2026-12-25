import { describe, it, expect } from 'vitest'
import {
  REPORT_TARGET_FIELDS,
  ReportReason,
  ReportRequest,
  ReportTargetKind,
} from '../src/reports'

describe('ReportRequest', () => {
  it('accepts a report of one catch, comment, review or profile', () => {
    expect(ReportRequest.parse({ catchId: 'c1', reason: 'spam' }).catchId).toBe('c1')
    expect(ReportRequest.parse({ commentId: 'cm1', reason: 'spam' }).commentId).toBe('cm1')
    expect(ReportRequest.parse({ promoId: 'p1', reason: 'spam' }).promoId).toBe('p1')
    expect(ReportRequest.parse({ reviewId: 'r1', reason: 'other' }).reviewId).toBe('r1')
    expect(ReportRequest.parse({ reportedUserId: 'u1', reason: 'harassment' }).reportedUserId).toBe('u1')
  })

  it('requires a target', () => {
    expect(() => ReportRequest.parse({ reason: 'spam' })).toThrow()
    expect(() => ReportRequest.parse({ reason: 'spam', details: 'a whole profile of it' })).toThrow()
  })

  it('allows exactly one target, not two', () => {
    expect(() => ReportRequest.parse({ catchId: 'c1', commentId: 'cm1', reason: 'spam' })).toThrow()
    expect(() => ReportRequest.parse({ catchId: 'c1', reviewId: 'r1', reason: 'spam' })).toThrow()
    expect(() => ReportRequest.parse({ catchId: 'c1', reportedUserId: 'u1', reason: 'spam' })).toThrow()
    expect(() =>
      ReportRequest.parse({ commentId: 'cm1', reviewId: 'r1', reportedUserId: 'u1', reason: 'spam' }),
    ).toThrow()
  })

  it('names the rule in the error so the server can show it', () => {
    const result = ReportRequest.safeParse({ reason: 'spam' })
    expect(result.success).toBe(false)
    expect(JSON.stringify(result.error?.issues)).toContain('exactly one')
  })

  it('rejects a blank or empty target id rather than treating it as absent', () => {
    expect(() => ReportRequest.parse({ catchId: '', reason: 'spam' })).toThrow()
    expect(() => ReportRequest.parse({ reportedUserId: '', reason: 'spam' })).toThrow()
  })

  it('still accepts the catch/comment shape the app already sends, details and all', () => {
    const parsed = ReportRequest.parse({
      commentId: 'cm1',
      reason: 'nudity',
      details: '  photo in the comment  ',
    })
    expect(parsed.reason).toBe('nudity')
    expect(parsed.details).toBe('photo in the comment')
    expect(parsed.catchId).toBeUndefined()
    expect(parsed.reviewId).toBeUndefined()
  })

  it('caps details at 500 characters', () => {
    expect(() => ReportRequest.parse({ catchId: 'c1', reason: 'spam', details: 'x'.repeat(501) })).toThrow()
    expect(ReportRequest.parse({ catchId: 'c1', reason: 'spam', details: 'x'.repeat(500) }).details).toHaveLength(500)
  })

  it('requires a known reason', () => {
    expect(() => ReportRequest.parse({ catchId: 'c1' })).toThrow()
    expect(() => ReportRequest.parse({ catchId: 'c1', reason: 'rude' })).toThrow()
  })
})

describe('ReportReason', () => {
  it('keeps every existing code', () => {
    for (const reason of ['spam', 'harassment', 'hate', 'nudity', 'violence', 'false_info', 'other']) {
      expect(ReportReason.parse(reason)).toBe(reason)
    }
  })

  it('adds illegal_fishing', () => {
    expect(ReportReason.parse('illegal_fishing')).toBe('illegal_fishing')
    expect(ReportRequest.parse({ catchId: 'c1', reason: 'illegal_fishing' }).reason).toBe('illegal_fishing')
  })
})

describe('ReportTargetKind', () => {
  it('is catch, comment, review, profile or promo', () => {
    expect(ReportTargetKind.options).toEqual(['catch', 'comment', 'review', 'profile', 'promo'])
  })
})

describe('REPORT_TARGET_FIELDS', () => {
  it('lists every target field ReportRequest accepts', () => {
    expect([...REPORT_TARGET_FIELDS]).toEqual(['catchId', 'commentId', 'reviewId', 'promoId', 'reportedUserId'])
    for (const field of REPORT_TARGET_FIELDS) {
      expect(() => ReportRequest.parse({ [field]: 'id-1', reason: 'spam' })).not.toThrow()
    }
  })
})
