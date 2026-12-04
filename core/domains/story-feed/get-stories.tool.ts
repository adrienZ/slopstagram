import { tool } from "ai";
import { z } from "zod";
import { PageOffsetSchema } from "@@/core/utils/paging.ts";
import { getStories, StoryPageSchema, type StoryFeedReadRuntime } from "./story-reads.ts";

const DESCRIPTION = `Lists the stories of every account published in the last 24 hours, the latest first. Each story has its id (copy it as is), its owner as @username, its date, its media type, Instagram's caption, what vision analysis saw and read on it (each null when unknown), its stickers and its places.

Use it when the message asks about the latest stories without naming an account: "what was posted today?", "show me the latest stories".
Do not use it for one account: use searchStoriesByUser. Do not use it for a summary of what an account did: use getFeedUserSummaries.

Outcomes: "stories" holds up to 5 stories, "total" counts every story of the last 24 hours and "nextOffset" is the offset of the next page, null on the last one. When "stories" is empty, say that no story was published in the last 24 hours.`;

export function createGetStoriesTool(runtime: StoryFeedReadRuntime) {
  return tool({
    description: DESCRIPTION,
    inputSchema: z.object({ offset: PageOffsetSchema }),
    outputSchema: StoryPageSchema,
    execute: (input) => getStories(runtime, input, new Date()),
  });
}
