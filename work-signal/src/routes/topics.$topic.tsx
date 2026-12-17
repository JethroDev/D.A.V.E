import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/AppShell";
import { StoryFeed } from "@/components/StoryFeed";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/topics/$topic")({
  head: ({ params }) => meta(params.topic, `Grouped stories about ${params.topic}.`),
  component: TopicPage,
});

function TopicPage() {
  const { topic } = Route.useParams();
  return (
    <>
      <Link to="/topics" className="text-xs text-primary hover:underline">← All topics</Link>
      <PageHeader title={topic} />
      <StoryFeed key={topic} initialTopic={topic} />
    </>
  );
}
