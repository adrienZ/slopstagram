import { z } from "zod";
import type { InstagramUserRepository } from "@@/core/domains/database/repositories/instagram-user-repository.ts";
import type {
  StoryRepository,
  UserTimelineStory,
} from "@@/core/domains/database/repositories/story-repository.ts";
import type { VisionRepository } from "@@/core/domains/database/repositories/vision-repository.ts";
import { readCurrentVisionResult } from "@@/core/domains/vision/vision-analysis.ts";
import { pageOf } from "@@/core/utils/paging.ts";
import { getMediaType } from "./story-feed.ts";

const STORY_PAGE_SIZE = 5;

interface StoryVisionRuntime {
  vision: Pick<VisionRepository, "findByMediaPk">;
}

export interface StoryRead {
  /** The story's media pk, to copy as is. */
  id: string;
  /** The story's author, as `@username`. */
  owner: string;
  /** ISO date of publication. */
  date: string;
  mediaType: "image" | "video" | null;
  /** Instagram's accessibility caption. */
  caption: string | null;
  /** What vision analysis saw on the preview image. */
  description: string | null;
  /** The text vision analysis read on the preview image. */
  text: string | null;
  stickers: Array<string>;
  places: Array<string>;
}

const StoryReadSchema = z.object({
  id: z.string(),
  owner: z.string(),
  date: z.string(),
  mediaType: z.enum(["image", "video"]).nullable(),
  caption: z.string().nullable(),
  description: z.string().nullable(),
  text: z.string().nullable(),
  stickers: z.array(z.string()),
  places: z.array(z.string()),
}) satisfies z.ZodType<StoryRead>;

function nonEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";

  return trimmed.length === 0 ? null : trimmed;
}

function toStoryRead(runtime: StoryVisionRuntime, entry: UserTimelineStory): StoryRead {
  const vision = readCurrentVisionResult(runtime.vision.findByMediaPk(entry.story.pk));

  return {
    id: entry.story.pk,
    owner: `@${entry.username}`,
    date: new Date(entry.taken_at * 1000).toISOString(),
    mediaType: getMediaType(entry.story.media_type),
    caption: nonEmpty(entry.story.accessibility_caption),
    description: nonEmpty(vision?.visual),
    text: nonEmpty(vision?.text),
    stickers: entry.stickers,
    places: entry.locations,
  };
}

export interface StoryPage {
  stories: Array<StoryRead>;
  total: number;
  nextOffset: number | null;
}

export const StoryPageSchema = z.object({
  stories: z.array(StoryReadSchema),
  total: z.number(),
  nextOffset: z.number().nullable(),
}) satisfies z.ZodType<StoryPage>;

function storyPage(
  runtime: StoryVisionRuntime,
  entries: Array<UserTimelineStory>,
  offset = 0,
): StoryPage {
  const { items, total, nextOffset } = pageOf(entries, offset, STORY_PAGE_SIZE);

  return { stories: items.map((entry) => toStoryRead(runtime, entry)), total, nextOffset };
}

export interface StoryFeedReadRuntime extends StoryVisionRuntime {
  stories: Pick<StoryRepository, "listActive">;
}

/** The stories of the last 24 hours, the latest first. */
export function getStories(
  runtime: StoryFeedReadRuntime,
  input: { offset?: number },
  now: Date,
): StoryPage {
  return storyPage(runtime, runtime.stories.listActive(now), input.offset);
}

export type StoryLookup = { status: "found"; story: StoryRead } | { status: "unknown"; id: string };

export const StoryLookupSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("found"), story: StoryReadSchema }),
  z.object({ status: z.literal("unknown"), id: z.string() }),
]) satisfies z.ZodType<StoryLookup>;

export interface StoryByIdRuntime extends StoryVisionRuntime {
  stories: Pick<StoryRepository, "listTimelineStories">;
}

export function searchStoryById(runtime: StoryByIdRuntime, id: string): StoryLookup {
  const wanted = id.trim();
  const entry = runtime.stories.listTimelineStories([wanted]).at(0);

  return entry === undefined
    ? { status: "unknown", id: wanted }
    : { status: "found", story: toStoryRead(runtime, entry) };
}

export type AccountStories =
  | ({ status: "found"; handle: string } & StoryPage)
  | { status: "unknown"; username: string };

export const AccountStoriesSchema = z.discriminatedUnion("status", [
  StoryPageSchema.extend({ status: z.literal("found"), handle: z.string() }),
  z.object({ status: z.literal("unknown"), username: z.string() }),
]) satisfies z.ZodType<AccountStories>;

export interface StoriesByUserRuntime extends StoryVisionRuntime {
  stories: Pick<StoryRepository, "listByUsername">;
  users: Pick<InstagramUserRepository, "listAll">;
}

/** Every stored story of one account, the latest first. Ignores an `@` prefix and letter case. */
export function searchStoriesByUser(
  runtime: StoriesByUserRuntime,
  input: { username: string; offset?: number },
): AccountStories {
  const wanted = input.username.trim().replace(/^@/u, "");

  const account = runtime.users
    .listAll()
    .find(({ username }) => username.toLowerCase() === wanted.toLowerCase());

  if (account === undefined) {
    return { status: "unknown", username: wanted };
  }

  return {
    status: "found",
    handle: `@${account.username}`,
    ...storyPage(runtime, runtime.stories.listByUsername(account.username), input.offset),
  };
}
