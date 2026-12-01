import { z } from "zod";
import type { StoryCardData } from "./story-cards.ts";

const StickerPresentationSchema = z.object({
  key: z.string(),
  kind: z.string(),
  label: z.string(),
  place: z.object({ category: z.string().optional(), hasCoordinates: z.boolean() }).optional(),
  title: z.string(),
  profileUrl: z.string().optional(),
  avatarUrl: z.string().optional(),
});

const MusicStickerItemSchema = z.object({
  key: z.string(),
  label: z.string(),
  preview: z
    .object({
      id: z.string(),
      description: z.string(),
      audioUrl: z.string().nullable(),
      artworkUrl: z.string().nullable(),
      durationMs: z.number().nullable(),
      sourceKind: z.enum(["music_asset", "story_audio"]),
    })
    .nullable(),
});

const StoryCardDataSchema = z.object({
  stickerDetails: z
    .object({
      text: z.string().optional(),
      stickers: z.array(StickerPresentationSchema).optional(),
      music: z.array(MusicStickerItemSchema),
    })
    .optional(),
  mediaPk: z.string(),
  publishedAt: z.string().optional(),
  username: z.string(),
  preview: z.string(),
  alt: z.string(),
  url: z.string(),
  userName: z.string(),
  avatar: z.string().optional(),
  position: z.number(),
  count: z.number(),
  mediaType: z.string(),
  stickers: z.string(),
  locations: z.string(),
  igCaption: z.string(),
  appleCaption: z.string(),
  visionOcr: z.string(),
  visionDescription: z.string(),
  visionOutdated: z
    .object({
      currentModel: z.string(),
      currentPromptHash: z.string(),
      model: z.string(),
      promptHash: z.string(),
    })
    .optional(),
}) satisfies z.ZodType<StoryCardData>;

/** What `/api/story-cards` answers: the browser validates it like any other response. */
export const StoryCardsSchema = z.array(StoryCardDataSchema);
