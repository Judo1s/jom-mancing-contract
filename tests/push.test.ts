import { describe, it, expect } from 'vitest'
import { NotificationPreferences, RegisterPushTokenRequest, UpdateNotificationPreferencesRequest } from '../src/push'

describe('RegisterPushTokenRequest', () => {
  it('accepts an Expo push token with a platform', () => {
    expect(() =>
      RegisterPushTokenRequest.parse({ token: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]', platform: 'android' }),
    ).not.toThrow()
  })

  it('rejects an empty token', () => {
    expect(() => RegisterPushTokenRequest.parse({ token: '', platform: 'ios' })).toThrow()
  })

  it('rejects a platform outside ios/android', () => {
    expect(() => RegisterPushTokenRequest.parse({ token: 'ExponentPushToken[abc]', platform: 'web' })).toThrow()
  })
})

describe('NotificationPreferences', () => {
  it('accepts a dialect or null', () => {
    expect(NotificationPreferences.parse({ casualReminders: true, casualDialect: 'kelate' }).casualDialect).toBe('kelate')
    expect(NotificationPreferences.parse({ casualReminders: true, casualDialect: null }).casualDialect).toBeNull()
  })

  it('rejects an unknown dialect', () => {
    expect(() => UpdateNotificationPreferencesRequest.parse({ casualDialect: 'klingon' })).toThrow()
  })

  it('lets a PATCH carry one field alone', () => {
    expect(UpdateNotificationPreferencesRequest.parse({ casualDialect: 'utara' })).toEqual({ casualDialect: 'utara' })
    expect(UpdateNotificationPreferencesRequest.parse({ casualReminders: false })).toEqual({ casualReminders: false })
  })
})
