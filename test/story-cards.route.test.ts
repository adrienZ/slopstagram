import { expect, test } from "vitest";
import { handleStoryCardsRequest } from "../app/routes/api/story-cards.ts";
import { createWorld, imageStoryPk, musicStoryPk, plainStoryPk } from "./setup/report-world.ts";

function storyCardsRequest(ids: Array<string>) {
  const query = new globalThis.URLSearchParams(ids.map((id) => ["id", id]));

  return new globalThis.Request(`http://localhost:3000/api/story-cards?${query.toString()}`);
}

test("answers the cards of the stories asked for, in the order asked, counted among their owner's, without the unknown ones", async (context) => {
  const world = await createWorld(context);
  await world.run();

  const response = handleStoryCardsRequest(
    world.runtime,
    storyCardsRequest([plainStoryPk, "1", imageStoryPk, musicStoryPk]),
  );

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toMatchObject([
    {
      mediaPk: plainStoryPk,
      username: "user_072",
      preview: `/media/story-previews/${plainStoryPk}.jpg`,
      position: 1,
      count: 2,
    },
    {
      mediaPk: imageStoryPk,
      username: "user_008",
      preview: `/media/story-previews/${imageStoryPk}.jpg`,
      position: 1,
      count: 1,
    },
    { mediaPk: musicStoryPk, username: "user_072", position: 2, count: 2 },
  ]);
});

test("refuses more story ids than a chat message can read", async (context) => {
  const world = await createWorld(context);

  const response = handleStoryCardsRequest(
    world.runtime,
    storyCardsRequest(Array.from({ length: 51 }, (_, index) => String(index))),
  );

  expect(response.status).toBe(400);
});
