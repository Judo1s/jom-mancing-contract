import { describe, it, expect } from 'vitest'
import { ContentScreenErrorCode, ErrorResponse } from '../src/common'

describe('ContentScreenErrorCode', () => {
  it('has the one code the server sends when its content screen rejects text', () => {
    expect(ContentScreenErrorCode.options).toEqual(['CONTENT_REJECTED'])
    expect(ContentScreenErrorCode.parse('CONTENT_REJECTED')).toBe('CONTENT_REJECTED')
  })

  it('rejects an unknown code', () => {
    expect(() => ContentScreenErrorCode.parse('CONTENT_BLOCKED')).toThrow()
  })

  it('sits beside the existing error body, which keeps its shape', () => {
    expect(ErrorResponse.parse({ error: 'Your post contains language we cannot publish.' }).error).toContain('language')
  })
})
