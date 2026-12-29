import { z } from 'zod'

// The `code` beside a 429 from POST /api/chatbot and /api/chatbot/stream when the day's
// questions are used up (PLAN_LIMITS in premium.ts), so the app can offer Premium.
export const CHAT_LIMIT_CODE = 'CHAT_DAILY_LIMIT'

export const ChatRole = z.enum(['USER', 'ASSISTANT'])
export type ChatRole = z.infer<typeof ChatRole>

// Visual supplements Digital Otai attaches beneath a reply. Built server-side from tool
// results only, never from model text. Optional on ChatMessageItem: absent on user
// messages, on text-only replies, and on every message stored before 0.41.0.
export const ChatSpeciesPhoto = z.object({
  type: z.literal('SPECIES'),
  speciesId: z.string(),
  malayName: z.string(),
  englishName: z.string().nullable(),
  scientificName: z.string().nullable(),
  imageUrl: z.string(),
  // Licence attribution (CC BY-SA) — must be shown wherever the image is.
  imageCredit: z.string().nullable(),
})
export type ChatSpeciesPhoto = z.infer<typeof ChatSpeciesPhoto>

export const ChatYoutubeVideo = z.object({
  type: z.literal('YOUTUBE_VIDEO'),
  videoId: z.string(),
  title: z.string(),
  channelTitle: z.string(),
  thumbnailUrl: z.string(),
})
export type ChatYoutubeVideo = z.infer<typeof ChatYoutubeVideo>

export const ChatCatchPhoto = z.object({
  type: z.literal('CATCH_PHOTO'),
  catchId: z.string(),
  imageUrl: z.string(),
  speciesName: z.string().nullable(),
  // Extra fish on the same catch; the weight/length belong to `speciesName`. Empty when
  // there are none. Parsing defaults it to [], but the app casts responses instead of
  // parsing them, so against a server that predates the field it can be undefined at
  // runtime: read it with `?? []`.
  otherSpeciesNames: z.array(z.string()).default([]),
  weightGrams: z.number().int().nullable(),
  kolamName: z.string().nullable(),
})
export type ChatCatchPhoto = z.infer<typeof ChatCatchPhoto>

export const ChatKolamCard = z.object({
  type: z.literal('KOLAM'),
  kolamId: z.string(),
  name: z.string(),
  state: z.string().nullable(),
  avgRating: z.number().nullable(),
  thumbnailUrl: z.string().nullable(),
})
export type ChatKolamCard = z.infer<typeof ChatKolamCard>

// A tournament from the Events tab. Instants are ISO datetimes, formatted on the phone the
// way the Events tab formats them; fees are in sen, null meaning none listed.
export const ChatEventCard = z.object({
  type: z.literal('EVENT'),
  eventId: z.string(),
  title: z.string(),
  spotName: z.string(),
  state: z.string().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  entryFeeSen: z.number().int().nullable(),
  prizePoolSen: z.number().int().nullable(),
  imageUrl: z.string().nullable(),
})
export type ChatEventCard = z.infer<typeof ChatEventCard>

export const ChatMediaItem = z.discriminatedUnion('type', [
  ChatSpeciesPhoto,
  ChatYoutubeVideo,
  ChatCatchPhoto,
  ChatKolamCard,
  ChatEventCard,
])
export type ChatMediaItem = z.infer<typeof ChatMediaItem>

export const ChatMessageItem = z.object({
  id: z.string(),
  role: ChatRole,
  content: z.string(),
  createdAt: z.string(), // ISO datetime
  media: z.array(ChatMediaItem).optional(),
})
export type ChatMessageItem = z.infer<typeof ChatMessageItem>

// GET /api/chatbot/threads
export const ChatThreadSummary = z.object({
  id: z.string(),
  title: z.string().nullable(),
  updatedAt: z.string(),
  lastMessage: z.string().nullable(),
})
export type ChatThreadSummary = z.infer<typeof ChatThreadSummary>

export const ChatThreadListResponse = z.object({
  threads: z.array(ChatThreadSummary),
})
export type ChatThreadListResponse = z.infer<typeof ChatThreadListResponse>

// GET /api/chatbot/threads/:id
export const ChatThreadDetail = z.object({
  id: z.string(),
  title: z.string().nullable(),
  messages: z.array(ChatMessageItem),
})
export type ChatThreadDetail = z.infer<typeof ChatThreadDetail>

// POST /api/chatbot — threadId omitted/null starts a new thread.
export const SendMessageRequest = z.object({
  threadId: z.string().nullable().optional(),
  message: z.string().min(1),
})
export type SendMessageRequest = z.infer<typeof SendMessageRequest>

export const SendMessageResponse = z.object({
  threadId: z.string(),
  reply: ChatMessageItem,
})
export type SendMessageResponse = z.infer<typeof SendMessageResponse>

// POST /api/chatbot/stream — newline-delimited JSON, one event per line. `step` and
// `text` arrive while the answer is prepared; exactly one `done` or `error` ends it.
// Clients should ignore event types and step codes they do not know.
export const ChatProgressStep = z.enum([
  'THINKING',
  'SEARCH_KOLAM',
  'LOOKUP_SPECIES',
  'CHECK_SCHEDULE',
  'SEARCH_YOUTUBE',
  'SEARCH_EVENTS',
  'CHECK_TIDE',
  'WRITING',
])
export type ChatProgressStep = z.infer<typeof ChatProgressStep>

export const ChatStreamEvent = z.discriminatedUnion('type', [
  z.object({ type: z.literal('step'), step: ChatProgressStep, label: z.string().optional() }),
  z.object({ type: z.literal('text'), delta: z.string() }),
  z.object({ type: z.literal('done'), threadId: z.string(), reply: ChatMessageItem }),
  z.object({ type: z.literal('error'), message: z.string() }),
])
export type ChatStreamEvent = z.infer<typeof ChatStreamEvent>
