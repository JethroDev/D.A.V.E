import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { StoryFeed } from "@/components/StoryFeed";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/saved-reports")({
  head: () => meta("Saved Reports", "Stories you have saved for later."),
  component: () => (
    <>
      <PageHeader title="Saved Reports" description="Saved in this browser for now — they'll sync once the backend is enabled." />
      <StoryFeed onlySaved />
    </>
  ),
});
