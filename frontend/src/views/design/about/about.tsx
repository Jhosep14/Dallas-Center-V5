import { EngausAboutPreview } from "@/views/design/about/EngausAboutPreview";
import { AboutConcept } from "@/views/design/about/AboutConcept";
import { aboutConcepts } from "@/views/design/about/about-concepts";

type Concept =
  (typeof aboutConcepts)[number]["id"] | "front-page" | "a-week-at-engaus";
export default function AboutPreview({ concept }: { concept: Concept }) {
  if (concept === "front-page" || concept === "a-week-at-engaus")
    return <EngausAboutPreview variant={concept} />;
  return <AboutConcept concept={concept} />;
}
