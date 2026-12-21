import type { DashboardData } from "./useDashboard";
import { ClassSelect } from "./ClassSelect";
import { levels } from "./levels";

export function Directory({
  admin,
  t,
  groups,
  save,
  chosen,
  visible,
  search,
  setSearch,
  setSelected,
}: DashboardData) {
  return (
    <section className="dashboard-section" id="directory">
      <div className="heading-row">
        <h2>{admin ? t("Account directory") : t("Student roster")}</h2>
        <label className="field">
          {t("Search")}
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Name, email, ID or role")}
          />
        </label>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Name")}</th>
              <th>{t("Email")}</th>
              {admin && <th>{t("Role")}</th>}
              <th>{t("Class")}</th>
              <th>{t("English level")}</th>
              <th>{t("Actions")}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((u) => (
              <tr key={u.id}>
                <td>
                  {u.first_name} {u.last_name}
                </td>
                <td>{u.email}</td>
                {admin && <td>{t(u.role)}</td>}
                <td>
                  {groups.data.groups.find((g) => g.id === u.class_id)?.name ||
                    t("Not enrolled")}
                </td>
                <td>{u.english_level}</td>
                <td>
                  {admin ? (
                    <button
                      className="text-button"
                      onClick={() => setSelected(u.id)}
                    >
                      {t("Edit account")}
                    </button>
                  ) : (
                    <form
                      className="inline-form"
                      onSubmit={(e) =>
                        void save(e, "/api/learning/level", "POST", {
                          userId: u.id,
                        })
                      }
                    >
                      <select name="level" defaultValue={u.english_level}>
                        {levels.map((l) => (
                          <option key={l} value={l}>
                            {t(l)}
                          </option>
                        ))}
                      </select>
                      <button className="text-button">{t("Save level")}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {admin && (
        <div className="split admin-forms">
          <details className="surface">
            <summary>{t("Create an account")}</summary>
            <form
              className="form-grid"
              onSubmit={(e) => void save(e, "/api/users")}
            >
              <label className="field">
                {t("Full name")}
                <input name="name" required />
              </label>
              <label className="field">
                {t("Username")}
                <input name="username" minLength={3} maxLength={24} required />
              </label>
              <label className="field">
                {t("Email")}
                <input name="email" type="email" required />
              </label>
              <label className="field">
                {t("Initial password")}
                <input name="password" type="password" minLength={8} required />
              </label>
              <label className="field">
                {t("Role")}
                <select name="role">
                  {["visitor", "student", "teacher", "admin"].map((role) => (
                    <option key={role} value={role}>
                      {t(role)}
                    </option>
                  ))}
                </select>
              </label>
              <ClassSelect groups={groups.data.groups} />
              <button className="button">{t("Create account")}</button>
            </form>
          </details>
          <section className="surface">
            <h3>{t("Edit account")}</h3>
            {chosen ? (
              <form
                key={chosen.id}
                className="form-grid"
                onSubmit={(e) =>
                  void save(e, "/api/users", "PATCH", { id: chosen.id })
                }
              >
                <label className="field">
                  {t("Email")}
                  <input
                    name="email"
                    type="email"
                    defaultValue={chosen.email}
                    required
                  />
                </label>
                <label className="field">
                  {t("Date of birth")}
                  <input
                    name="dateOfBirth"
                    type="date"
                    defaultValue={chosen.date_of_birth || ""}
                    max={new Date().toISOString().slice(0, 10)}
                  />
                </label>
                <label className="field">
                  {t("First name")}
                  <input
                    name="firstName"
                    defaultValue={chosen.first_name}
                    required
                  />
                </label>
                <label className="field">
                  {t("Last name")}
                  <input
                    name="lastName"
                    defaultValue={chosen.last_name}
                    required
                  />
                </label>
                <label className="field">
                  {t("Role")}
                  <select name="role" defaultValue={chosen.role}>
                    {["visitor", "student", "teacher", "admin"].map((role) => (
                      <option key={role} value={role}>
                        {t(role)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  {t("Account status")}
                  <select
                    name="accountStatus"
                    defaultValue={chosen.account_status}
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="suspended">{t("Suspended")}</option>
                  </select>
                </label>
                <label className="field">
                  {t("Learning level")}
                  <select name="level" defaultValue={chosen.english_level}>
                    {levels.map((l) => (
                      <option key={l} value={l}>
                        {t(l)}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button">{t("Save account")}</button>
              </form>
            ) : (
              <p>{t("Select an account from the directory.")}</p>
            )}
          </section>
        </div>
      )}
    </section>
  );
}
