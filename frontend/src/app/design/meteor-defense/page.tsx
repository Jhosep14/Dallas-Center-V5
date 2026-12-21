import MeteorPreview from "@/views/games/meteor-defense/preview";

export const metadata = {
  title: "S.O.S. · A1 | Dallas Center",
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <MeteorPreview
      initialMode={(await searchParams).mode === "es" ? "es" : "en"}
    />
  );
}
