import { requireAccount } from "../models/auth/session";
import type { RoleGroup } from "../../../shared/activities/role-play";
import { assignRole } from "../models/activities/vacation/activity";
import { units } from "../models/activities/units";

export async function assessmentUnits() {
  await requireAccount("admin");
  return units;
}

export async function vacationAssessment(
  _: unknown,
  { group }: { group: RoleGroup },
) {
  await requireAccount("admin");
  return assignRole(group);
}
