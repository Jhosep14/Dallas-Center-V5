import type { Person } from "@/graphql/classroom.types";
import type { DashboardData } from "./useDashboard";
import { useAccount } from "@/views/components/AccountProvider";
import { levels } from "./levels";

const games = [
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
];

export function Assignments({ t, assignments, save }: DashboardData) {
  return (
    <section className="dashboard-section" id="assignments">
      <h2>{t("Game assignments")}</h2>
      <div className="split">
        <section className="surface">
          <h3>{t("Assign practice")}</h3>
          <form
            className="form-grid"
            onSubmit={(e) => void save(e, "/api/assignments")}
          >
            <label className="field">
              {t("Game")}
              <select name="game">
                {games.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {t("Assigned level")}
              <select name="level">
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {t(l)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {t("Required sets")}
              <input
                name="requiredSets"
                type="number"
                min="1"
                max="6"
                defaultValue="1"
              />
            </label>
            <label className="field">
              {t("Assignment group \u2014 optional")}
              <select name="groupId">
                <option value="">{t("Select learners below")}</option>
                {assignments.data.groups.map((g) => (
                  <option value={g.id} key={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <LearnerCheckboxes users={assignments.data.users} />
            <button className="button">{t("Assign game")}</button>
          </form>
        </section>
        <section className="surface">
          <h3>{t("Create an assignment group")}</h3>
          <form
            className="form-grid"
            onSubmit={(e) => void save(e, "/api/assignment-groups")}
          >
            <label className="field">
              {t("Group name")}
              <input name="name" required />
            </label>
            <LearnerCheckboxes users={assignments.data.users} />
            <button className="button">{t("Save group")}</button>
          </form>
          {assignments.data.groups.map((g) => (
            <p key={g.id}>
              {g.name} · {g.members.length} {t("learners")}
            </p>
          ))}
        </section>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Learner")}</th>
              <th>{t("Game")}</th>
              <th>{t("Level")}</th>
              <th>{t("Required sets")}</th>
              <th>{t("Status")}</th>
            </tr>
          </thead>
          <tbody>
            {assignments.data.assignments.map((a) => (
              <tr key={a.id}>
                <td>
                  {a.first_name} {a.last_name}
                </td>
                <td>{a.game_code}</td>
                <td>{a.playable_level}</td>
                <td>{a.required_sets}</td>
                <td>{a.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function LearnerCheckboxes({ users }: { users: Person[] }) {
  const { t } = useAccount();
  return (
    <fieldset className="learner-checks">
      <legend>{t("Learners")}</legend>
      {users.map((u) => (
        <label className="check-field" key={u.id}>
          <input name="userIds" type="checkbox" value={u.id} />
          {u.first_name} {u.last_name}
        </label>
      ))}
    </fieldset>
  );
}
