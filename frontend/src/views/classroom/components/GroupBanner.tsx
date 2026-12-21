import { mvc as m } from "@/styles/mvc";
export function GroupBanner({
  level,
  lazy = false,
  sizes = "(max-width: 850px) calc(100vw - 40px), 1280px",
}: {
  level: string;
  lazy?: boolean;
  sizes?: string;
}) {
  const band = ["A1", "A2"].includes(level)
    ? "basic"
    : ["B1", "B2"].includes(level)
      ? "intermediate"
      : ["C1", "C2"].includes(level)
        ? "advanced"
        : null;
  if (!band) return null;
  return (
    <img
      className={m("classwork-group-banner")}
      src={`/mvc/images/classwork/english-${band}.webp`}
      srcSet={`/mvc/images/classwork/english-${band}-720.webp 720w, /mvc/images/classwork/english-${band}.webp 1440w`}
      sizes={sizes}
      width={1440}
      height={400}
      alt=""
      loading={lazy ? "lazy" : "eager"}
      decoding="async"
    />
  );
}
