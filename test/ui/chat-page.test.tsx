import { afterEach, beforeEach, expect, test, vi, type TestContext } from "vitest";
import { screen, within } from "@testing-library/react";
import { http } from "msw";
import { Route } from "../../app/routes/chat.tsx";
import { loadChatPage } from "../../app/loaders/chat.ts";
import { handleChatRequest } from "../../app/routes/api/chat.ts";
import { handleStoryCardsRequest } from "../../app/routes/api/story-cards.ts";
import { createPageRenderer } from "../render-page.ts";
import { createMockServer } from "../setup/mock-server.ts";
import {
  assistantGreeting,
  assistantThinking,
  createWorld,
  musicStoryPk,
  now,
  placeId,
  plainStoryPk,
} from "../setup/report-world.ts";
import { seedLongConnectionGraphDatabase } from "../setup/mention-graph-seed.ts";

const server = createMockServer();

beforeEach(() => {
  // The Assistant reads the story feed of the current time.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(now);
});

afterEach(() => {
  vi.useRealTimers();
});

/** The browser's fetch is the boundary: chat requests reach the real route handler. */
async function mountChat(world: Awaited<ReturnType<typeof createWorld>>) {
  let gate: PromiseWithResolvers<void> | undefined;
  server.use(
    http.post("*/api/chat", async ({ request }) => {
      await gate?.promise;

      return await handleChatRequest(world.runtime, request);
    }),
    http.get("*/api/story-cards", ({ request }) => handleStoryCardsRequest(world.runtime, request)),
  );
  const page = await createPageRenderer(Route, loadChatPage(world), "/chat").mountRoute("/chat");

  return {
    ...page,
    world,
    hold: () => {
      gate = Promise.withResolvers();

      return gate;
    },
    ask: async (text: string) => {
      await page.user.type(screen.getByRole("textbox", { name: "Message" }), text);
      await page.user.click(screen.getByRole("button", { name: "Envoyer" }));
    },
  };
}

async function fetchedWorld(context: TestContext, options: Parameters<typeof createWorld>[1] = {}) {
  const world = await createWorld(context, options);
  await world.run();

  return world;
}

test("asking about an account traces the read, then renders the written answer", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  const gate = chat.hold();
  await chat.ask("What did @user_072 post today?");
  // The thread shows the question and the send button waits for the answer.
  expect(screen.getByRole("region", { name: "Messages" })).toHaveTextContent(
    "What did @user_072 post today?",
  );
  expect(screen.getByRole("button", { name: "Envoyer" })).toBeDisabled();
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("");
  gate.resolve();

  const bold = await screen.findByText("answer");
  // The model writes markdown: the chat renders it instead of showing its marks.
  expect(bold.tagName).toBe("STRONG");
  expect(screen.getByText("getFeedUserSummaries")).toBeVisible();
  // The trace shows what the Assistant asked the tool.
  expect(screen.getByText('{"usernames":["user_072"]}')).toBeVisible();
  // Its mentions are the stickers of the story feed.
  const answerSticker = screen.getAllByRole("link", { name: "@user_072" }).at(-1);
  expect(answerSticker).toHaveAttribute("href", "/users/user_072");
  expect(answerSticker?.querySelector("img")).toHaveAttribute(
    "src",
    "/media/avatars/700000000000068.jpg",
  );
  // A mention of an account that is unknown stays plain text.
  expect(screen.getByText(/@user_999/u)).toBeVisible();
  expect(screen.queryByRole("link", { name: "@user_999" })).not.toBeInTheDocument();
  // What the Assistant read is kept behind its trace line.
  expect(screen.queryByText("Summary of user_072")).not.toBeInTheDocument();
  await chat.user.click(screen.getByRole("button", { name: /^getFeedUserSummaries\b/u }));
  const read = within(screen.getByRole("list", { name: "Résumés lus" }));
  expect(read.getByText("2 stories dans les dernières 24 heures")).toBeVisible();
  expect(read.getByText("Summary of user_072")).toBeVisible();
  // The reasoning is available, collapsed.
  const [reasoning] = screen.getAllByRole("button", { name: "Raisonnement" });
  expect(reasoning).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText(assistantThinking)).not.toBeInTheDocument();
  await chat.user.click(reasoning);
  expect(screen.getByText(assistantThinking)).toBeVisible();
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Envoyer" })).toBeEnabled());
});

test("a summary read shows its stories, fading in one after the other, and a click opens one in the lightbox", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("What did @user_072 post today?");
  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^getFeedUserSummaries\b/u }));

  const stories = await screen.findByRole("list", { name: "Stories de @user_072" });
  const items = within(stories).getAllByRole("listitem");
  expect(items.map((item) => item.style.getPropertyValue("--stagger-index"))).toStrictEqual([
    "0",
    "1",
  ]);
  expect(items.at(0)).toHaveClass("tw:animate-[story-fade-in_320ms_ease-out_both]");

  await chat.user.click(
    within(stories).getByRole("button", { name: `Ouvrir aperçu ${plainStoryPk}` }),
  );
  const dialog = within(await screen.findByRole("dialog"));
  expect(dialog.getByRole("link", { name: /user_072/u })).toHaveAttribute(
    "href",
    "/users/user_072",
  );
  await chat.user.click(dialog.getByRole("button", { name: "Image suivante" }));
  expect(dialog.getByRole("img", { name: `aperçu ${musicStoryPk}` })).toBeVisible();
  await chat.user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  // The chat keeps its URL: the open story is the chat's own state.
  expect(chat.router.state.location.href).toBe("/chat");
});

test("the story tools trace the stories they read, or say what they did not find", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Stories of @user_072");
  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^searchStoriesByUser\b/u }));
  const stories = await screen.findByRole("list", { name: "Stories de @user_072" });
  expect(
    within(stories)
      .getAllByRole("button")
      .map((button) => button.dataset.storyPreview),
  ).toStrictEqual([musicStoryPk, plainStoryPk]);

  await chat.ask("Story 1");
  await vi.waitFor(() => {
    expect(screen.getAllByText("answer")).toHaveLength(2);
  });
  await chat.user.click(screen.getByRole("button", { name: /^searchStoryById\b/u }));
  expect(screen.getByText("Aucune story n’a l’identifiant 1.")).toBeVisible();
});

test("several accounts trace one read of their summaries", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Are @user_072 and @user_999 together?");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^getFeedUserSummaries\b/u }));
  const read = within(screen.getByRole("list", { name: "Résumés lus" }));
  expect(read.getByText("Summary of user_072")).toBeVisible();
  expect(read.getByText("Aucun compte ne s’appelle @user_999.")).toBeVisible();
});

test("asking which accounts there are traces the read, which lists the accounts", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Quels comptes connais-tu ?");

  const bold = await screen.findByText("answer");
  expect(bold.tagName).toBe("STRONG");
  expect(screen.queryByRole("list", { name: "Comptes" })).not.toBeInTheDocument();
  await chat.user.click(screen.getByRole("button", { name: /^listAccounts\b/u }));
  const items = within(screen.getByRole("list", { name: "Comptes" })).getAllByRole("listitem");
  // The read is plain text: no sticker, link or avatar.
  expect(items[0]).toHaveTextContent("@user_008");
  expect(items[1]).toHaveTextContent("@user_072");
  expect(within(items[0]).queryByRole("link")).not.toBeInTheDocument();
});

test("asking which accounts there are before any fetch run says there is none", async (context) => {
  const chat = await mountChat(await createWorld(context));

  await chat.ask("Which accounts do you know?");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^listAccounts\b/u }));
  expect(screen.getByText("Aucun compte.")).toBeVisible();
});

test("searching an account traces the search, which lists the matches", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Search user_0");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^searchAccounts\b/u }));

  const items = within(screen.getByRole("list", { name: "Comptes trouvés" })).getAllByRole(
    "listitem",
  );

  expect(items.map((item) => item.textContent)).toStrictEqual(["@user_008", "@user_072"]);
});

test("a search without a match says no account was found", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Search nobody");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^searchAccounts\b/u }));
  expect(screen.getByText("Aucun compte trouvé.")).toBeVisible();
});

test("a place the Assistant names links to that place on the map", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask(`Lieu instagram:${placeId}`);

  const link = await screen.findByRole("link", { name: "Synthetic Cafe" });
  expect(link).toHaveAttribute("href", `/map?place=instagram%3A${placeId}`);
  expect(link).not.toHaveAttribute("target");
  // What the Assistant read is kept behind its trace line.
  expect(screen.queryByText("1 Synthetic Street")).not.toBeInTheDocument();
  await chat.user.click(screen.getByRole("button", { name: /^getTaggedPlace\b/u }));
  const read = within(screen.getByRole("region", { name: "Lieu lu" }));
  expect(read.getByText("Synthetic Cafe · Cafe")).toBeVisible();
  expect(read.getByText("1 Synthetic Street")).toBeVisible();
  expect(read.getByRole("listitem")).toHaveTextContent("29 oct. · @user_008");
});

test("asking for the places traces the read, which lists the places", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Quels lieux ?");

  // The places the Assistant read link to the map wherever its answer names them, even where
  // the model forgot the place link or linked elsewhere.
  const links = await screen.findAllByRole("link", { name: "Synthetic Cafe" });
  expect(links.map((link) => link.getAttribute("href"))).toStrictEqual([
    `/map?place=instagram%3A${placeId}`,
    `/map?place=instagram%3A${placeId}`,
  ]);
  expect(screen.getByText("{}")).toBeVisible();
  await chat.user.click(screen.getByRole("button", { name: /^listTaggedPlaces\b/u }));
  const items = within(screen.getByRole("list", { name: "Lieux" })).getAllByRole("listitem");
  // The read is plain text: no link.
  expect(items.map((item) => item.textContent)).toStrictEqual([
    "Synthetic Cafe · Cafe · 1 story · @user_008",
  ]);
  expect(within(items[0]).queryByRole("link")).not.toBeInTheDocument();
});

test("searching a place traces the search, which lists the matches or says there is none", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Cherche lieux cafe");
  await screen.findAllByRole("link", { name: "Synthetic Cafe" });
  await chat.user.click(screen.getByRole("button", { name: /^searchTaggedPlaces\b/u }));
  expect(
    within(screen.getByRole("list", { name: "Lieux trouvés" })).getByRole("listitem"),
  ).toHaveTextContent("Synthetic Cafe · Cafe · 1 story · @user_008");

  await chat.ask("Cherche lieux louvre");
  await vi.waitFor(() => {
    expect(screen.getAllByRole("button", { name: /^searchTaggedPlaces\b/u })).toHaveLength(2);
  });
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Envoyer" })).toBeEnabled());
  const [, louvreSearch] = screen.getAllByRole("button", { name: /^searchTaggedPlaces\b/u });
  await chat.user.click(louvreSearch);
  expect(screen.getByText("Aucun lieu trouvé.")).toBeVisible();
});

async function mentionWorld(context: TestContext) {
  const world = await createWorld(context);
  await seedLongConnectionGraphDatabase(world.runtime);

  return world;
}

test("asking for the mention connections traces the read, which lists who mentioned whom", async (context) => {
  const chat = await mountChat(await mentionWorld(context));

  await chat.ask("Which mentions of ben_graph?");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^listMentionConnections\b/u }));

  const items = within(screen.getByRole("list", { name: "Connexions de mention" })).getAllByRole(
    "listitem",
  );

  expect(items.map((item) => item.textContent)).toStrictEqual([
    "@ben_graph – @cleo_graph · @cleo_graph → @ben_graph (1 story)",
    "@ben_graph – @ada_graph · @ben_graph → @ada_graph (1 story), @ada_graph → @ben_graph (1 story)",
  ]);
});

test("reading a mention connection traces its source stories, and says when there are more", async (context) => {
  const chat = await mountChat(await mentionWorld(context));

  await chat.ask("Connection cleo_graph and ada_graph");

  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^getMentionConnection\b/u }));
  const read = within(screen.getByRole("region", { name: "Connexion de mention lue" }));
  expect(read.getByText("@cleo_graph → @ada_graph (7 stories)")).toBeVisible();
  expect(read.getAllByRole("listitem")).toHaveLength(5);
  expect(read.getAllByRole("listitem")[0]).toHaveTextContent("26 juil. · @cleo_graph → @ada_graph");
  expect(read.getByText("7 stories au total.")).toBeVisible();
});

test("a name several stories carry traces its candidates, and a search lists the people found", async (context) => {
  const chat = await mountChat(await mentionWorld(context));

  await chat.ask("Connection ada_graph and Fixture name");
  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^getMentionConnection\b/u }));
  const candidates = within(screen.getByRole("region", { name: "Personnes nommées Fixture name" }));
  expect(candidates.getByText("2 personnes s’appellent Fixture name.")).toBeVisible();
  expect(candidates.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual([
    "Fixture name · avec @cleo_graph",
    "Fixture name · avec @ada_graph",
  ]);

  await chat.ask("Search mentions dup");
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Envoyer" })).toBeEnabled());
  await chat.user.click(screen.getByRole("button", { name: /^searchMentionPeople\b/u }));
  expect(
    within(screen.getByRole("list", { name: "Personnes trouvées" })).getByRole("listitem"),
  ).toHaveTextContent("@dup_graph · 1 connexion · 1 story");
});

test("a mention read without an observation says so", async (context) => {
  const chat = await mountChat(await mentionWorld(context));

  await chat.ask("Connection ben_graph and unknown_graph");
  await screen.findByText("answer");
  await chat.user.click(screen.getByRole("button", { name: /^getMentionConnection\b/u }));
  expect(
    screen.getByText("Aucune story de @ben_graph ne mentionne @unknown_graph, ni l’inverse."),
  ).toBeVisible();

  await chat.ask("Which mentions of zed?");
  await vi.waitFor(() => expect(screen.getByRole("button", { name: "Envoyer" })).toBeEnabled());
  await chat.user.click(screen.getByRole("button", { name: /^listMentionConnections\b/u }));
  expect(screen.getByText("Personne ne s’appelle zed dans les mentions.")).toBeVisible();
});

test("a tool the model invents still shows as a trace line with what it was asked", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Météo Synthetic City");

  await screen.findByText("answer");
  expect(screen.getByText("readTheWeather")).toBeVisible();
  expect(screen.getByText('{"city":"Synthetic City"}')).toBeVisible();
  // The page has no view of the tool: the trace line does not open.
  expect(screen.queryByRole("button", { name: /^readTheWeather\b/u })).not.toBeInTheDocument();
});

test("a greeting is answered without reading any data", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Bonjour !");

  const greeting = await screen.findByText(assistantGreeting);
  expect(greeting).toBeVisible();
  // No tool part: no trace line and no sticker.
  const thread = within(screen.getByRole("region", { name: "Messages" }));
  expect(thread.queryByText(/^(?:get|list|search)\w+$/u)).not.toBeInTheDocument();
  expect(thread.queryByRole("link")).not.toBeInTheDocument();
});

test("an unreachable chat model is reported, and an empty message is not sent", async (context) => {
  const world = await fetchedWorld(context, { ollama: { chat: "unreachable" } });
  const chat = await mountChat(world);

  await chat.user.click(screen.getByRole("button", { name: "Envoyer" }));
  expect(world.ollama.requests.filter(({ kind }) => kind === "chat")).toStrictEqual([]);
  // Enter sends the message.
  await chat.user.type(screen.getByRole("textbox", { name: "Message" }), "Hello{Enter}");

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("Le modèle n’a pas répondu.");
});

test("typing @ suggests the saved accounts, filtered as I type, and the keyboard picks one", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));
  const field = screen.getByRole("textbox", { name: "Message" });

  await chat.user.type(field, "What did @");
  const suggestions = screen.getByRole("listbox", { name: "Suggestions de mentions" });
  const options = within(suggestions).getAllByRole("option");
  expect(options.map((option) => option.textContent)).toStrictEqual(["@user_008", "@user_072"]);
  expect(options.map((option) => option.querySelector("img")?.getAttribute("src"))).toStrictEqual([
    "/media/avatars/700000000000001.jpg",
    "/media/avatars/700000000000068.jpg",
  ]);
  // The first suggestion is active, and the field points at it.
  expect(field).toHaveAttribute("aria-controls", suggestions.id);
  expect(field).toHaveAttribute("aria-activedescendant", options[0]?.id);
  expect(options[0]).toHaveAttribute("aria-selected", "true");

  await chat.user.type(field, "USER_07");
  expect(
    within(screen.getByRole("listbox", { name: "Suggestions de mentions" }))
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toStrictEqual(["@user_072"]);
  await chat.user.keyboard("{Backspace}{Backspace}");
  await chat.user.keyboard("{ArrowDown}");
  const active = screen.getByRole("option", { name: "@user_072" });
  expect(active).toHaveAttribute("aria-selected", "true");
  expect(field).toHaveAttribute("aria-activedescendant", active.id);

  // Enter picks the active suggestion instead of sending the message.
  await chat.user.keyboard("{Enter}");
  expect(field).toHaveValue("What did @user_072 ");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(field).not.toHaveAttribute("aria-activedescendant");
  expect(chat.world.ollama.requests.filter(({ kind }) => kind === "chat")).toStrictEqual([]);

  // Tab picks too, in the middle of the text, which stays after the inserted Mention.
  await chat.user.type(field, "and @user_0 post?");
  await chat.user.keyboard("{ArrowLeft>6/}");
  await chat.user.keyboard("{Tab}");
  expect(field).toHaveValue("What did @user_072 and @user_008 post?");
  expect(field).toHaveFocus();
  await chat.user.keyboard("all ");
  expect(field).toHaveValue("What did @user_072 and @user_008 all post?");
  await chat.user.keyboard("{End}");

  // Escape closes the suggestions and leaves the text as typed.
  await chat.user.type(field, "or @user");
  await chat.user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(field).toHaveValue("What did @user_072 and @user_008 all post?or @user");
});

test("clicking a suggestion inserts the mention, which the Assistant receives", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));
  const field = screen.getByRole("textbox", { name: "Message" });

  await chat.user.type(field, "Quoi de neuf chez @72");
  await chat.user.click(screen.getByRole("option", { name: "@user_072" }));
  expect(field).toHaveValue("Quoi de neuf chez @user_072 ");
  expect(field).toHaveFocus();
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

  await chat.user.type(field, "?{Enter}");

  // The message reached the Assistant as plain text, and its tool read the mentioned account.
  await screen.findByText("answer");
  expect(chat.world.ollama.requests.find(({ kind }) => kind === "chat")?.prompt).toBe(
    "Quoi de neuf chez @user_072 ?",
  );
  expect(screen.getByText("getFeedUserSummaries")).toBeVisible();
});

test("only the mentions of saved accounts are highlighted in the field", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));
  const field = screen.getByRole("textbox", { name: "Message" });

  await chat.user.type(field, "Compare @User_072, @user_404 and me@user_008.");

  expect(
    screen.getAllByText(/@/u, { selector: "mark" }).map((mark) => mark.textContent),
  ).toStrictEqual(["@User_072"]);
  // The highlight is painted behind the field, which keeps the exact text.
  const backdrop = screen.getByText("@User_072", { selector: "mark" }).parentElement;
  expect(backdrop).toHaveAttribute("aria-hidden", "true");
  expect(backdrop).toHaveTextContent("Compare @User_072, @user_404 and me@user_008.");
  expect(backdrop?.querySelector("img")).toBeNull();
});

test("a sent message shows the mentions of saved accounts as stickers", async (context) => {
  const chat = await mountChat(await fetchedWorld(context));

  await chat.ask("Compare @user_072 with @user_404 ");

  await screen.findByText("answer");
  const sent = screen.getByText("Compare", { exact: false, selector: "p" });
  expect(sent).toHaveTextContent("Compare @user_072 with @user_404");
  const stickers = within(sent).getAllByRole("link");
  expect(stickers.map((sticker) => sticker.textContent)).toStrictEqual(["@user_072"]);
  expect(stickers[0]).toHaveAttribute("href", "/users/user_072");
  expect(stickers[0]?.querySelector("img")).toHaveAttribute(
    "src",
    "/media/avatars/700000000000068.jpg",
  );
});
