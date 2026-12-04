import { createFileRoute } from "@tanstack/react-router";
import { getProductionRuntime } from "@@/core/domains/runtime/production-runtime.ts";
import { loadStoryCards } from "../../loaders/story-cards.ts";

/** More than a page of any Assistant tool, so one chat message never asks for too many. */
const MAX_STORY_IDS = 50;

export function handleStoryCardsRequest(
  runtime: Parameters<typeof loadStoryCards>[0],
  request: Request,
): Response {
  const ids = new globalThis.URL(request.url).searchParams.getAll("id");

  if (ids.length > MAX_STORY_IDS) {
    return new globalThis.Response("Too many story ids", { status: 400 });
  }

  return globalThis.Response.json(loadStoryCards(runtime, ids));
}

export const Route = createFileRoute("/api/story-cards")({
  server: {
    handlers: {
      GET: ({ request }) => handleStoryCardsRequest(getProductionRuntime(), request),
    },
  },
});
