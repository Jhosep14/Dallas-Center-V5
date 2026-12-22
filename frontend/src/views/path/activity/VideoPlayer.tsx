"use client";

// Video temporal
export function VideoPlayer({ title }: { title: string }) {
  return (
    <video
      controls
      aria-label={title}
      className="aspect-video w-full rounded-2xl bg-black"
    />
  );
}
