import { useAsync } from "react-use";
import type { StoryCardData } from "../utils/story-cards.ts";
import { StoryCardsSchema } from "../utils/story-card-schema.ts";

async function fetchStoryCards(ids: Array<string>): Promise<Array<StoryCardData>> {
  if (ids.length === 0) {
    return [];
  }

  const query = new globalThis.URLSearchParams(ids.map((id) => ["id", id]));
  const response = await globalThis.fetch(`/api/story-cards?${query.toString()}`);

  if (!response.ok) {
    throw new Error(`story cards answered ${response.status}`);
  }

  return StoryCardsSchema.parse(await response.json());
}

/** The cards of stories an Assistant tool read, which its output names by id only. */
export function useStoryCards(ids: Array<string>) {
  const key = ids.join(",");

  const state = useAsync(
    async () => await fetchStoryCards(key === "" ? [] : key.split(",")),
    [key],
  );

  return { failed: state.error !== undefined, stories: state.value ?? [] };
}
