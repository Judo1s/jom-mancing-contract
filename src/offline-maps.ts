import { z } from 'zod'

// Maps saved on the phone (Premium). Malaysia is cut into squares, one per zoom-10 map tile
// and about 39 km across; the app downloads the squares under the area the angler chose.

/** A square's name: the x and y of its zoom-10 tile, such as "801_503". */
export const OfflineMapCell = z.string().regex(/^\d{1,4}_\d{1,4}$/)

/** GET /api/offline-maps. What can be downloaded, from where, and how big each file is. */
export const OfflineMapsResponse = z.object({
  /** Changes when the map is redrawn; files saved under another version are out of date. */
  version: z.string().min(1),
  /** Each file is `${baseUrl}/${cell}.jmmap`, and the zoomed-out country `${baseUrl}/overview.jmmap`. */
  baseUrl: z.string().url(),
  overviewBytes: z.number().int().positive(),
  /** Every square there is, with its size in bytes. */
  cells: z.record(OfflineMapCell, z.number().int().positive()),
})
export type OfflineMapsResponse = z.infer<typeof OfflineMapsResponse>

/** `code` on the errors of GET /api/offline-maps. */
export const OfflineMapsErrorCode = z.enum(['PREMIUM_REQUIRED', 'OFFLINE_MAPS_UNAVAILABLE'])
export type OfflineMapsErrorCode = z.infer<typeof OfflineMapsErrorCode>
