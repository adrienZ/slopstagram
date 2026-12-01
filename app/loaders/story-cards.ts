import "@tanstack/react-start/server-only";
import type { AppleVisionRepository } from "@@/core/domains/database/repositories/apple-vision-repository.ts";
import type { InstagramUserRepository } from "@@/core/domains/database/repositories/instagram-user-repository.ts";
import type { StoryRepository } from "@@/core/domains/database/repositories/story-repository.ts";
import type { VisionRepository } from "@@/core/domains/database/repositories/vision-repository.ts";
import type { StoryCardData } from "../utils/story-cards.ts";
import { createOwnerStoryCards } from "./account-timeline.ts";
import { loadSidebarUsers } from "./sidebar-users.ts";

interface StoryCardsRuntime {
  appleVision: Pick<AppleVisionRepository, "findByMediaPk">;
  stories: Pick<StoryRepository, "listTimelineStories">;
  users: Pick<InstagramUserRepository, "listAll">;
  vision: Pick<VisionRepository, "findByMediaPk">;
}

/** The cards of the stories asked for, in the order asked, without the unknown ones. */
export function loadStoryCards(
  runtime: StoryCardsRuntime,
  mediaPks: Array<string>,
): Array<StoryCardData> {
  const sidebarUsers = loadSidebarUsers(runtime);
  const stories = runtime.stories.listTimelineStories(mediaPks);

  const cardByMediaPk = new Map(
    [...Map.groupBy(stories, ({ owner_pk: ownerPk }) => ownerPk).values()]
      .flatMap((owned) => createOwnerStoryCards(runtime, owned, sidebarUsers))
      .map((card) => [card.mediaPk, card]),
  );

  const cards = mediaPks.flatMap((mediaPk) => cardByMediaPk.get(mediaPk) ?? []);

  // The lightbox counts a story among its owner's, in the order the chat shows them.
  return cards.map((card) => {
    const owned = cards.filter(({ username }) => username === card.username);

    return { ...card, position: owned.indexOf(card) + 1, count: owned.length };
  });
}
