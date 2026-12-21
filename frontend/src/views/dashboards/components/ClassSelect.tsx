import type { StaffGroup } from "@/graphql/dashboard.types";
import { useAccount } from "@/views/components/AccountProvider";

export function ClassSelect({ groups }: { groups: StaffGroup[] }) {
  const { t } = useAccount();
  return (
    <label className="field">
      {t("Class")}
      <select name="classId" required>
        {groups.map((g) => (
          <option value={g.id} key={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
