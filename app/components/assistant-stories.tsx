import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useStoryCards } from "../hooks/use-story-cards.ts";
import { Lightbox } from "./lightbox.tsx";
import { StoryCard } from "./story-card.tsx";

/** The stories an Assistant tool read: a click opens them in the lightbox, without leaving the chat. */
export function AssistantStories({ ids, label }: { ids: Array<string>; label: string }) {
  const { t } = useTranslation();
  const { failed, stories } = useStoryCards(ids);
  const [openStory, setOpenStory] = useState<string>();

  if (failed) {
    return <p className="tw:text-muted-foreground">{t("common.previewUnavailable")}</p>;
  }

  return (
    <>
      <ul aria-label={label} className="tw:grid tw:max-w-sm tw:grid-cols-4 tw:gap-2">
        {stories.map((story, index) => (
          <li
            key={story.mediaPk}
            className="tw:min-w-0 tw:animate-[story-fade-in_320ms_ease-out_both] tw:[animation-delay:calc(var(--stagger-index)*60ms)] tw:motion-reduce:animate-none"
            style={{ "--stagger-index": index }}
          >
            <StoryCard story={story} size="gallery" onOpenStory={setOpenStory} />
          </li>
        ))}
      </ul>
      <Lightbox
        stories={stories}
        selectedStory={openStory}
        linkToProfile
        onOpenStory={setOpenStory}
      />
    </>
  );
}
