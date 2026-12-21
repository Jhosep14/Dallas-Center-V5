import { notFound, redirect } from "next/navigation";
import AboutPreview from "@/views/design/about/about";
import { aboutConcepts } from "@/views/design/about/about-concepts";

export const metadata = {
  title: "About Us design previews | Dallas Center",
  robots: { index: false, follow: false },
};

const previousPreviews: Record<string, string> = {
  "open-book": "in-conversation",
  "level-guide": "try-it",
  "classroom-path": "find-your-route",
};

export function generateStaticParams() {
  return [
    "front-page",
    "a-week-at-engaus",
    ...aboutConcepts.map(({ id }) => id),
    ...Object.keys(previousPreviews),
  ].map((concept) => ({ concept }));
}

export default async function Page({
  params,
}: {
  params: Promise<{ concept: string }>;
}) {
  const { concept } = await params;
  if (Object.hasOwn(previousPreviews, concept))
    redirect(`/design/about/${previousPreviews[concept]}`);
  if (concept === "front-page" || concept === "a-week-at-engaus")
    return <AboutPreview concept={concept} />;
  const selected = aboutConcepts.find(({ id }) => id === concept);
  if (!selected) notFound();
  return <AboutPreview concept={selected.id} />;
}
