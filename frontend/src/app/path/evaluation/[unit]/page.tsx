import PathEvaluationView from "@/views/path/evaluation/evaluation";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ unit: string }>;
  searchParams: Promise<{ level?: string }>;
}) {
  const { unit } = await params;
  const { level } = await searchParams;
  const parsed = Number.parseInt(unit, 10);
  const unitNumber = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  return (
    <PathEvaluationView unitNumber={unitNumber} level={level || "A1"} />
  );
}
