import type { DashboardData } from "./useDashboard";

export function LearningHistory({ t, learning, users }: DashboardData) {
  return (
    <section className="dashboard-section" id="learning">
      <h2>{t("Learning history")}</h2>
      {learning.error && <p role="alert">{learning.error}</p>}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Learner")}</th>
              <th>{t("Game")}</th>
              <th>{t("Level")}</th>
              <th>{t("Score")}</th>
              <th>{t("Completed")}</th>
            </tr>
          </thead>
          <tbody>
            {learning.data.results.map((v) => (
              <tr key={v.id}>
                <td>
                  {users.data.users.find((u) => u.id === v.user_id)?.email ||
                    v.user_id}
                </td>
                <td>{v.game_code}</td>
                <td>{v.playable_level}</td>
                <td>
                  {v.score}/{v.max_score}
                </td>
                <td>{new Date(v.attempted_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!learning.data.results.length && (
          <p>{t("No recorded game attempts yet.")}</p>
        )}
      </div>
    </section>
  );
}
