import { useTranslation } from "react-i18next";
import type {
  AccountStories,
  StoryLookup,
  StoryPage,
} from "@@/core/domains/story-feed/story-reads.ts";
import { AssistantStories } from "./assistant-stories.tsx";

function StoryPageDetails({ label, page }: { label: string; page: StoryPage }) {
  const { t } = useTranslation();

  if (page.stories.length === 0) {
    return <p>{t("assistant.noStories")}</p>;
  }

  return (
    <div className="tw:grid tw:gap-2">
      <AssistantStories ids={page.stories.map(({ id }) => id)} label={label} />
      {page.nextOffset !== null && (
        <p>{t("assistant.storiesOf", { shown: page.stories.length, total: page.total })}</p>
      )}
    </div>
  );
}

export function LatestStories({ page }: { page: StoryPage }) {
  const { t } = useTranslation();

  return <StoryPageDetails label={t("assistant.storiesRead")} page={page} />;
}

export function StoryLookupDetails({ lookup }: { lookup: StoryLookup }) {
  const { t } = useTranslation();

  return lookup.status === "unknown" ? (
    <p>{t("assistant.unknownStory", { id: lookup.id })}</p>
  ) : (
    <AssistantStories ids={[lookup.story.id]} label={t("assistant.storiesRead")} />
  );
}

export function AccountStoriesDetails({ read }: { read: AccountStories }) {
  const { t } = useTranslation();

  return read.status === "unknown" ? (
    <p>{t("assistant.unknownAccount", { handle: `@${read.username}` })}</p>
  ) : (
    <StoryPageDetails
      label={t("assistant.storiesOfAccount", { handle: read.handle })}
      page={read}
    />
  );
}
