import { AccessGate } from "@/views/components/AccessGate";
import Vacation from "@/views/activities/vacation/vacation";

export const metadata = {
  title: "Nice to meet you! · A1 | Dallas Center",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <AccessGate roles={["admin"]}>
      <Vacation />
    </AccessGate>
  );
}
