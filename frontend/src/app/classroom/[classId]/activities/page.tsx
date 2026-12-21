import ActivitiesPage from "@/views/classroom/activities/activities";

export default async function Page({
  params,
}: {
  params: Promise<{ classId: string }>;
}) {
  const { classId } = await params;
  return <ActivitiesPage classId={classId} />;
}
