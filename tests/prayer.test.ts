import { describe, expect, it } from 'vitest'
import { PRAYER_ZONES, PrayerDay, PrayerZoneCode, PrayerZoneResponse } from '../src/prayer'

const day = {
  date: '2026-01-01', hijri: '1447-07-11', imsak: '05:56', fajr: '06:06', syuruk: '07:17',
  dhuha: '07:42', dhuhr: '13:19', asr: '16:42', maghrib: '19:17', isha: '20:31',
}

describe('prayer', () => {
  it('lists 60 unique zones', () => {
    expect(new Set(PRAYER_ZONES.map((z) => z.code)).size).toBe(60)
    for (const z of PRAYER_ZONES) expect(z.code).toMatch(/^[A-Z]{3}\d{2}$/)
  })
  it('accepts a day as published, with or without imsak and dhuha', () => {
    expect(PrayerDay.safeParse(day).success).toBe(true)
    expect(PrayerDay.safeParse({ ...day, imsak: null }).success).toBe(true)
    expect(PrayerDay.safeParse({ ...day, dhuha: null }).success).toBe(true)
  })
  it('refuses times that are not a clock time', () => {
    for (const maghrib of ['24:10', '7:17', '19:17:00', '']) {
      expect(PrayerDay.safeParse({ ...day, maghrib }).success).toBe(false)
    }
  })
  it('knows real zones, and allows none for a position outside them', () => {
    expect(PrayerZoneCode.safeParse('SGR01').success).toBe(true)
    expect(PrayerZoneCode.safeParse('XXX99').success).toBe(false)
    expect(PrayerZoneResponse.parse({ zone: null })).toEqual({ zone: null })
  })
})
