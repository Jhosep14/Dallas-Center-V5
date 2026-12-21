"use client";
import type { Meeting } from "@/graphql/classroom.types";
import { useAccount } from "./AccountProvider";
export const days = [
  "",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

export function MeetingTimes({ schedule }: { schedule: Meeting[] }) {
  const { t } = useAccount();
  return schedule?.length ? (
    <>
      {schedule.map((meeting) => (
        <p key={meeting.id}>
          {t(days[meeting.weekday])} · {meeting.start_time}–{meeting.end_time}
        </p>
      ))}
    </>
  ) : (
    <p>{t("No meeting times listed.")}</p>
  );
}
