export const meta = (title: string, description: string) => ({
  meta: [
    { title: `${title} · D.A.V.E.` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · D.A.V.E.` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
