import { createFileRoute, Outlet } from "@tanstack/react-router";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/topics")({
  head: () => meta("Topics", "Overview of tracked topics and their story volume."),
  component: () => <Outlet />,
});
