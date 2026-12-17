import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { StoryFeed } from "@/components/StoryFeed";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/all-reports")({
  head: () => meta("All Reports", "RSS reports grouped into related stories, newest first."),
  component: () => (
    <>
      <PageHeader title="All Reports" description="RSS reports grouped into related stories, newest first." />
      <StoryFeed truncateSummaries />
    </>
  ),
});
