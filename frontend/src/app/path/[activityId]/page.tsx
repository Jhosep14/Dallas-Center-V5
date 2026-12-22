import PathActivity from "@/views/path/activity/activity";

export default async function Page({
  params,
}: {
  params: Promise<{ activityId: string }>;
}) {
  const { activityId } = await params;
  return <PathActivity key={activityId} activityId={activityId} />;
}
