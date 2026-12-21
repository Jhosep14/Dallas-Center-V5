import { randomUUID } from "node:crypto";
import { isLearningLevel } from "../../db/constants";
import { batch, one, readBatch, rows, run } from "../../db/queries";
import { requireAccount } from "../auth/session";
import { text } from "../users.model";
export async function assignmentData() {
  const s = await requireAccount();
  const staff = ["admin", "teacher"].includes(s.role);
  const [learners, assigned, groups, members] = await readBatch([
    [
      `SELECT u.id,u.first_name,u.last_name,u.email,e.class_id FROM users u
       LEFT JOIN enrollments e ON e.user_id=u.id LEFT JOIN classes c ON c.id=e.class_id
       WHERE u.role IN ('student','visitor') AND (?='admin' OR c.teacher_id=?)`,
      s.role,
      s.id,
    ],
    [
      `SELECT a.*,u.first_name,u.last_name FROM game_assignments a JOIN users u ON u.id=a.user_id
       LEFT JOIN enrollments e ON e.user_id=u.id LEFT JOIN classes c ON c.id=e.class_id
       WHERE ?='admin' OR (?='teacher' AND c.teacher_id=?) OR a.user_id=?
       ORDER BY a.assigned_at DESC`,
      s.role,
      s.role,
      s.id,
      s.id,
    ],
    [
      "SELECT g.* FROM student_groups g WHERE ?='admin' OR g.created_by_user_id=?",
      s.role,
      s.id,
    ],
    [
      `SELECT m.group_id,m.user_id FROM student_group_members m JOIN student_groups g ON g.id=m.group_id
       WHERE ?='admin' OR g.created_by_user_id=?`,
      s.role,
      s.id,
    ],
  ]);
  const users = staff ? learners : [{ id: s.id }];
  const ids = new Set(users.map((user) => user.id));
  const assignments = assigned.filter((assignment) =>
    ids.has(assignment.user_id),
  );
  for (const group of groups) {
    group.members = members
      .filter((member) => member.group_id === group.id)
      .map(({ user_id }) => ({ user_id }));
  }
  return { users, assignments, groups };
}
export async function saveAssignment(input: any) {
  const s = await requireAccount("teacher", "admin");
  const required = Number(input.requiredSets);
  if (
    ![
      "connections",
      "spelling-bee",
      "wordle",
      "strands",
      "deep-vocabulary",
      "hidden-words",
      "the-grammar",
      "browser",
      "processing-information",
      "party-pop",
      "word-association",
    ].includes(input.game)
  )
    throw new Error("Select an existing game.");
  if (
    !isLearningLevel(input.level) ||
    !Number.isInteger(required) ||
    required < 1 ||
    required > 6
  )
    throw new Error("Select a level and between 1 and 6 sets.");
  if (
    input.groupId &&
    s.role === "teacher" &&
    !(await one(
      "SELECT id FROM student_groups WHERE id=? AND created_by_user_id=?",
      input.groupId,
      s.id,
    ))
  )
    throw new Error("This assignment group belongs to another teacher.");
  const targets = [
    ...new Set<string>(
      input.groupId
        ? (
            await rows<any>(
              "SELECT user_id FROM student_group_members WHERE group_id=?",
              input.groupId,
            )
          ).map((r) => r.user_id)
        : input.userIds || [input.userId],
    ),
  ];
  if (!targets.length) throw new Error("Choose students or a group.");
  const visible = (await assignmentData()).users.map((u) => u.id);
  if (targets.some((id: string) => !visible.includes(id)))
    throw new Error("You can assign work only to your students.");
  for (const id of targets) {
    const baseline = Number(
      (
        await one<any>(
          "SELECT COUNT(*) AS n FROM game_results WHERE user_id=? AND game_code=? AND playable_level=? AND passed=1",
          id,
          input.game,
          input.level,
        )
      )?.n || 0,
    );
    await run(
      "INSERT INTO game_assignments(id,user_id,game_code,playable_level,required_sets,baseline_completed,assigned_by_user_id,status,assigned_at,updated_at) VALUES(?,?,?,?,?,?,?,'active',?,?) ON CONFLICT(user_id,game_code) DO UPDATE SET playable_level=excluded.playable_level,required_sets=excluded.required_sets,baseline_completed=excluded.baseline_completed,assigned_at=excluded.assigned_at,assigned_by_user_id=excluded.assigned_by_user_id,status='active',updated_at=excluded.updated_at",
      randomUUID(),
      id,
      text(input.game, "game", 60),
      input.level,
      required,
      baseline,
      s.id,
      new Date().toISOString(),
      new Date().toISOString(),
    );
  }
  return { saved: true };
}
export async function saveGroup(input: any) {
  const s = await requireAccount("teacher", "admin"),
    id = input.id || randomUUID();
  const visible = (await assignmentData()).users.map((u) => u.id);
  if (
    !Array.isArray(input.userIds) ||
    input.userIds.some((v: string) => !visible.includes(v))
  )
    throw new Error("Select students you manage.");
  const existing = await one<any>(
    "SELECT * FROM student_groups WHERE id=?",
    id,
  );
  if (existing && s.role !== "admin" && existing.created_by_user_id !== s.id)
    throw new Error("This group belongs to another teacher.");
  const now = new Date().toISOString();
  await batch([
    [
      "INSERT INTO student_groups(id,name,created_by_user_id,created_at,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,updated_at=excluded.updated_at",
      id,
      text(input.name, "group name", 100),
      s.id,
      now,
      now,
    ],
    ["DELETE FROM student_group_members WHERE group_id=?", id],
    ...[...new Set<string>(input.userIds)].map(
      (user: string) =>
        [
          "INSERT INTO student_group_members(group_id,user_id,added_at) VALUES(?,?,?)",
          id,
          user,
          now,
        ] as [string, ...unknown[]],
    ),
  ]);
  return { id };
}

export async function studentAssignments() {
  const s = await requireAccount();
  const data = await rows<any>(
    `SELECT a.*, (SELECT COUNT(*) FROM game_results r
        WHERE r.user_id=a.user_id AND r.game_code=a.game_code
          AND r.playable_level=a.playable_level AND r.passed=1) AS completed
      FROM game_assignments a WHERE a.user_id=? AND a.status='active'`,
    s.id,
  );
  return {
    assignments: data.map((a) => ({
      gameCode: a.game_code,
      playableLevel: a.playable_level,
      requiredSets: a.required_sets,
      completedSets: Math.max(0, a.completed - a.baseline_completed),
      remainingSets: Math.max(
        0,
        a.required_sets - (a.completed - a.baseline_completed),
      ),
      lifetimeCompletedSets: a.completed,
    })),
  };
}
