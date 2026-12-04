import { tool } from "ai";
import { z } from "zod";
import { searchStoryById, StoryLookupSchema, type StoryByIdRuntime } from "./story-reads.ts";

const DESCRIPTION = `Reads one story by its id, whatever its date: its owner as @username, its date, its media type, Instagram's caption, what vision analysis saw and read on it (each null when unknown), its stickers and its places.

Use it when the message gives a story id, or asks about one story whose id a getStories or searchStoriesByUser result gave. Never make up an id.
Do not use it to list stories.

Outcomes: "status" is "found" with the story, or "unknown" when no story has this id: say so.`;

export function createSearchStoryByIdTool(runtime: StoryByIdRuntime) {
  return tool({
    description: DESCRIPTION,
    inputSchema: z.object({
      id: z
        .string()
        .describe('The story id, as the message or a story result gave it. Example: "3456789012".'),
    }),
    outputSchema: StoryLookupSchema,
    execute: ({ id }) => searchStoryById(runtime, id),
  });
}
