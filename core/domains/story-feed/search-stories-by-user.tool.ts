import { tool } from "ai";
import { z } from "zod";
import { PageOffsetSchema } from "@@/core/utils/paging.ts";
import {
  AccountStoriesSchema,
  searchStoriesByUser,
  type StoriesByUserRuntime,
} from "./story-reads.ts";

const DESCRIPTION = `Lists the stories of one account over all time, the latest first. Each story has its id (copy it as is), its date, its media type, Instagram's caption, what vision analysis saw and read on it (each null when unknown), its stickers and its places.

Use it when the message mentions one account, usually as @username, and asks for its stories themselves, or for older stories than the last 24 hours: "show me the stories of @alice", "what did @alice post last week?".
Do not use it for a summary of what an account did in the last 24 hours: use getFeedUserSummaries.

Outcomes: "status" is "found" with "handle" (@username: copy it as is), "stories" holding up to 5 stories, "total" counting every story of the account and "nextOffset", the offset of the next page, null on the last one; or "unknown" when no account has this username: say so. When "stories" is empty, say that the account has no story.`;

export function createSearchStoriesByUserTool(runtime: StoriesByUserRuntime) {
  return tool({
    description: DESCRIPTION,
    inputSchema: z.object({
      username: z
        .string()
        .describe(
          'The account\'s Instagram username, as mentioned in the message. An "@" prefix and letter case are ignored. Example: "alice" for "show me the stories of @alice".',
        ),
      offset: PageOffsetSchema,
    }),
    outputSchema: AccountStoriesSchema,
    execute: (input) => searchStoriesByUser(runtime, input),
  });
}
