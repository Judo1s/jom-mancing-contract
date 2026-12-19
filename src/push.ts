import { z } from 'zod'

// POST/DELETE /api/push-tokens — the app registers its Expo push token after sign-in
// and again on every launch (the token can rotate), and unregisters on logout. The
// server upserts by token, so repeat registrations are free.
//
// The token travels in the body rather than a URL path on both verbs: an Expo push
// token is literally `ExponentPushToken[xxxx]`, and square brackets in a path segment
// invite encoding bugs for no benefit.
export const RegisterPushTokenRequest = z.object({
  // Shape is validated for real server-side by Expo.isExpoPushToken, which owns the
  // rule. This bound only rejects empty strings and absurd lengths.
  token: z.string().min(1).max(256),
  platform: z.enum(['ios', 'android']),
})
export type RegisterPushTokenRequest = z.infer<typeof RegisterPushTokenRequest>

// GET/PATCH /api/notification-preferences: the user's switches for pushes that are not
// a reply to something someone did. Strikes, comments, follows and restocks are not
// here: they are the app working, not the app reaching out.
//
// casualReminders: the occasional "cuaca cantik esok, jom mancing" nudge. App Store
// guideline 4.5.4 requires promotional pushes to be switchable inside the app, which
// is why this exists before the first one is sent.
export const NotificationPreferences = z.object({
  casualReminders: z.boolean(),
})
export type NotificationPreferences = z.infer<typeof NotificationPreferences>

export const UpdateNotificationPreferencesRequest = NotificationPreferences.partial()
export type UpdateNotificationPreferencesRequest = z.infer<typeof UpdateNotificationPreferencesRequest>
