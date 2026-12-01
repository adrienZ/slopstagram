import { expect, test } from "vitest";
import {
  readFeedUserSummariesByUsername,
  type FeedUserSummary,
  type FeedUserSummaryRuntime,
} from "@@/core/domains/story-feed/feed-user-summary.ts";
import { loadStoryFeed } from "../app/loaders/story-feed.ts";
import {
  createWorld,
  imageStoryPk,
  musicStoryPk,
  now,
  plainStoryPk,
} from "./setup/report-world.ts";
import { fixDate } from "./mock-helpers.ts";

fixDate(now);

function readFeedUserSummary(
  runtime: FeedUserSummaryRuntime,
  username: string,
  at: Date,
): FeedUserSummary | undefined {
  return readFeedUserSummariesByUsername(runtime, [username], at)[0]?.outcome;
}

test("reads the user summary the story feed shows, ignoring an @ prefix and letter case", async (context) => {
  const world = await createWorld(context);
  await world.run();

  const summaryPrompts = world.ollama.requests.filter(({ kind }) => kind === "summary");
  expect(summaryPrompts).toHaveLength(2);

  for (const { prompt } of summaryPrompts) {
    expect(prompt).toContain("Synthetic scene");
  }

  const feedSummaries = loadStoryFeed(world, now).users.map(({ user, summary }) => ({
    summary,
    username: user.username,
  }));

  expect(feedSummaries).toStrictEqual([
    { summary: "Summary of user_072", username: "user_072" },
    { summary: "Summary of user_008", username: "user_008" },
  ]);
  expect(readFeedUserSummary(world, "@User_072", now)).toStrictEqual({
    status: "found",
    storyCount: 2,
    storyIds: [plainStoryPk, musicStoryPk],
    summary: "Summary of user_072",
    username: "user_072",
  });
  expect(readFeedUserSummary(world, "user_008", now)).toStrictEqual({
    status: "found",
    storyCount: 1,
    storyIds: [imageStoryPk],
    summary: "Summary of user_008",
    username: "user_008",
  });
});

test("an unsaved username is an unknown account", async (context) => {
  const world = await createWorld(context);
  await world.run();

  expect(readFeedUserSummary(world, "@user_999", now)).toStrictEqual({
    error: "unknown_account",
    status: "error",
  });
});

test("an account whose stories left the last 24 hours has no summary to show", async (context) => {
  const world = await createWorld(context);
  await world.run();
  const nextDay = new Date(now.getTime() + 24 * 3600 * 1000);

  expect(loadStoryFeed(world, nextDay).users).toStrictEqual([]);
  expect(readFeedUserSummary(world, "user_008", nextDay)).toStrictEqual({
    reason: "no_stories_in_last_24h",
    status: "missing",
    username: "user_008",
  });
});

test("an account whose summary the fetch run could not generate gets none, and the read never asks Ollama", async (context) => {
  const world = await createWorld(context, { ollama: { summary: "server-error" } });
  await world.run();
  const requests = world.ollama.requests.length;

  expect(loadStoryFeed(world, now).users.map(({ summary }) => summary)).toStrictEqual([
    undefined,
    undefined,
  ]);
  expect(readFeedUserSummary(world, "user_072", now)).toStrictEqual({
    reason: "not_generated",
    status: "missing",
    username: "user_072",
  });
  expect(world.ollama.requests).toHaveLength(requests);
});
