import type { ToolSet } from "ai";
import { createListAccountsTool } from "@@/core/domains/accounts/list-accounts.tool.ts";
import { createSearchAccountsTool } from "@@/core/domains/accounts/search-accounts.tool.ts";
import { createGetMentionConnectionTool } from "@@/core/domains/mention-connections/get-mention-connection.tool.ts";
import { createListMentionConnectionsTool } from "@@/core/domains/mention-connections/list-mention-connections.tool.ts";
import { createSearchMentionPeopleTool } from "@@/core/domains/mention-connections/search-mention-people.tool.ts";
import { createGetTaggedPlaceTool } from "@@/core/domains/places/get-tagged-place.tool.ts";
import { createListTaggedPlacesTool } from "@@/core/domains/places/list-tagged-places.tool.ts";
import { createSearchTaggedPlacesTool } from "@@/core/domains/places/search-tagged-places.tool.ts";
import { createGetFeedUserSummariesTool } from "@@/core/domains/story-feed/get-feed-user-summaries.tool.ts";
import { createGetStoriesTool } from "@@/core/domains/story-feed/get-stories.tool.ts";
import { createSearchStoriesByUserTool } from "@@/core/domains/story-feed/search-stories-by-user.tool.ts";
import { createSearchStoryByIdTool } from "@@/core/domains/story-feed/search-story-by-id.tool.ts";

// A tool module missing from the registry fails `knip --production` as an unused file.

/**
 * Reasoning is off after a read: with it on, a small model often answers inside its reasoning and sends no text.
 * The story searches are reads: they return whole stories, so the answer follows them.
 */
const readTools = {
  getFeedUserSummaries: createGetFeedUserSummariesTool,
  getMentionConnection: createGetMentionConnectionTool,
  getStories: createGetStoriesTool,
  getTaggedPlace: createGetTaggedPlaceTool,
  listAccounts: createListAccountsTool,
  listMentionConnections: createListMentionConnectionsTool,
  listTaggedPlaces: createListTaggedPlacesTool,
  searchStoriesByUser: createSearchStoriesByUserTool,
  searchStoryById: createSearchStoryByIdTool,
};

/** The model keeps reasoning after a lookup, to decide what to read next. */
const lookupTools = {
  searchAccounts: createSearchAccountsTool,
  searchMentionPeople: createSearchMentionPeopleTool,
  searchTaggedPlaces: createSearchTaggedPlacesTool,
};

const assistantToolRegistry = { ...readTools, ...lookupTools };

type AssistantToolRegistry = typeof assistantToolRegistry;

export type AssistantToolName = keyof AssistantToolRegistry;

type UnionToIntersection<Union> = (Union extends unknown ? (value: Union) => void : never) extends (
  value: infer Intersection,
) => void
  ? Intersection
  : never;

export type AssistantToolsRuntime = UnionToIntersection<
  Parameters<AssistantToolRegistry[AssistantToolName]>[0]
>;

export type AssistantTools = {
  [Name in AssistantToolName]: ReturnType<AssistantToolRegistry[Name]>;
};

export function createAssistantTools(runtime: AssistantToolsRuntime): ToolSet {
  return Object.fromEntries(
    Object.entries(assistantToolRegistry).map(([name, create]) => [name, create(runtime)]),
  );
}

export function writesAnswerAfter(toolNames: Array<string>): boolean {
  return toolNames.some((name) => Object.hasOwn(readTools, name));
}
