import type {
  AssignmentData,
  ClassOptions,
  DirectoryAccount,
  LearningResult,
  StaffGroup,
} from "@/graphql/dashboard.types";
import { useState } from "react";
import { action, useResource } from "@/graphql/useResource";
import { useAccount } from "@/views/components/AccountProvider";

export function useDashboard(admin: boolean) {
  const account = useAccount();
  const { t } = account;
  const groups = useResource<{ groups: StaffGroup[] }>("/api/classroom", {
      groups: [],
    }),
    users = useResource<{ users: DirectoryAccount[] }>("/api/users", {
      users: [],
    }),
    reference = useResource<ClassOptions>(
      admin ? "/api/admin/reference" : null,
      {
        periods: [],
        books: [],
        teachers: [],
      },
    ),
    assignments = useResource<AssignmentData>("/api/assignments", {
      users: [],
      groups: [],
      assignments: [],
    }),
    learning = useResource<{ results: LearningResult[] }>("/api/learning", {
      results: [],
    });
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [feedback, setFeedback] = useState(""),
    [error, setError] = useState("");
  async function refresh() {
    await Promise.all([
      groups.refresh(),
      users.refresh(),
      assignments.refresh(),
      learning.refresh(),
      reference.refresh(),
    ]);
  }
  async function save(
    e: React.FormEvent<HTMLFormElement>,
    path: string,
    method = "POST",
    extra: Record<string, unknown> = {},
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const p: Record<string, unknown> = { ...Object.fromEntries(fd), ...extra };
    if (fd.has("userIds")) p.userIds = fd.getAll("userIds");
    try {
      setError("");
      setFeedback("");
      await action(path, p, method);
      setFeedback(t("Changes saved."));
      await refresh();
      await account.refreshSession();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  const visible = users.data.users.filter((u) =>
    `${u.first_name} ${u.last_name} ${u.email} ${u.id} ${u.role}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const chosen = users.data.users.find((u) => u.id === selected);
  const loadError =
    groups.error ||
    users.error ||
    assignments.error ||
    learning.error ||
    reference.error;
  return {
    admin,
    t,
    groups,
    users,
    reference,
    assignments,
    learning,
    search,
    setSearch,
    setSelected,
    feedback,
    error,
    refresh,
    save,
    visible,
    chosen,
    loadError,
  };
}

export type DashboardData = ReturnType<typeof useDashboard>;
