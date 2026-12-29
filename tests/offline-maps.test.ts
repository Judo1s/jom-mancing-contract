import { describe, expect, it } from 'vitest'
import { OfflineMapCell, OfflineMapsResponse } from '../src'

const good = { version: '2026-12-16.0', baseUrl: 'https://img.example.com/offline-maps/2026-12-16.0', overviewBytes: 1, cells: { '801_503': 12 } }

describe('OfflineMapsResponse', () => {
  it('accepts the list the server sends', () => {
    expect(OfflineMapsResponse.parse(good)).toEqual(good)
  })

  it('refuses names that could leave the folder they are saved in', () => {
    for (const cell of ['../x', '801/503', '801_503/..', '', '801_', '99999_1']) expect(OfflineMapCell.safeParse(cell).success).toBe(false)
    expect(OfflineMapsResponse.safeParse({ ...good, cells: { '../../etc': 1 } }).success).toBe(false)
  })

  it('refuses an empty file or a missing address', () => {
    expect(OfflineMapsResponse.safeParse({ ...good, cells: { '801_503': 0 } }).success).toBe(false)
    expect(OfflineMapsResponse.safeParse({ ...good, baseUrl: '' }).success).toBe(false)
  })
})
