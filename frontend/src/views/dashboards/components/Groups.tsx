import type { DashboardData } from "./useDashboard";
import Link from "next/link";
import { MeetingTimes, days } from "@/views/components/MeetingTimes";
import { ClassSelect } from "./ClassSelect";

export function Groups({
  admin,
  t,
  groups,
  users,
  reference,
  save,
}: DashboardData) {
  return (
    <section className="dashboard-section" id="groups">
      <h2>{t("Class groups")}</h2>
      <div className="course-grid">
        {groups.data.groups.map((g) => (
          <article className="course-card" key={g.id}>
            <h3>{g.name}</h3>
            <p>
              {g.level} · {g.code}
            </p>
            <p>
              {g.teacher} · {g.students.length} {t("students")}
            </p>
            <MeetingTimes schedule={g.schedule} />
            <p>
              <Link
                className="text-link"
                href={`/classroom/${g.id}/activities`}
              >
                {t("Open classwork \u2192")}
              </Link>
            </p>
            <p>
              <Link className="text-link" href="/books">
                {t("Course book:")}
                {g.book_title}
              </Link>
            </p>
          </article>
        ))}
      </div>
      {admin && (
        <div className="admin-forms">
          <details className="surface">
            <summary>{t("Create or edit a class")}</summary>
            <form
              className="form-grid"
              onSubmit={(e) => void save(e, "/api/admin/classes")}
            >
              <label className="field">
                Existing class ID — leave empty to create
                <input name="id" />
              </label>
              <div className="split">
                <label className="field">
                  {t("Group name")}
                  <input name="name" required />
                </label>
                <label className="field">
                  {t("Group identifier")}
                  <input name="code" required />
                </label>
              </div>
              <div className="split">
                <label className="field">
                  {t("Course level")}
                  <select name="level">
                    {["A1", "A2", "B1", "B2", "C1", "C2"].map((l) => (
                      <option key={l} value={l}>
                        {t(l)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  {t("Group letter")}
                  <input
                    name="groupLetter"
                    pattern="[A-Z]"
                    maxLength={1}
                    defaultValue="A"
                    required
                  />
                </label>
                <label className="field">
                  {t("Monthly course price (USD)")}
                  <input
                    name="monthlyPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue="0"
                    required
                  />
                </label>
              </div>
              <label className="field">
                {t("Teacher")}
                <select name="teacherId" required>
                  {reference.data.teachers.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.first_name} {t.last_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t("Course book")}
                <select name="bookId" required>
                  {reference.data.books.map((b) => (
                    <option value={b.id} key={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t("Academic period")}
                <select name="periodId" required>
                  {reference.data.periods.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <button className="button">Save class</button>
            </form>
          </details>
          <div className="split">
            <section className="surface">
              <h3>{t("Enroll or move a student")}</h3>
              <form
                className="form-grid"
                onSubmit={(e) => void save(e, "/api/admin/enroll")}
              >
                <label className="field">
                  {t("Learner")}
                  <select name="userId" required>
                    {users.data.users
                      .filter((u) => ["student", "visitor"].includes(u.role))
                      .map((u) => (
                        <option value={u.id} key={u.id}>
                          {u.first_name} {u.last_name} · {u.email}
                        </option>
                      ))}
                  </select>
                </label>
                <ClassSelect groups={groups.data.groups} />
                <button className="button">{t("Save enrollment")}</button>
              </form>
            </section>
            <section className="surface">
              <h3>{t("Weekly timetable")}</h3>
              <form
                className="form-grid"
                onSubmit={(e) => void save(e, "/api/admin/schedule")}
              >
                <ClassSelect groups={groups.data.groups} />
                <label className="field">
                  {t("Day")}
                  <select name="weekday">
                    {days.slice(1).map((d, i) => (
                      <option value={i + 1} key={d}>
                        {t(d)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="split">
                  <label className="field">
                    {t("Start")}
                    <input name="startTime" type="time" required />
                  </label>
                  <label className="field">
                    {t("End")}
                    <input name="endTime" type="time" required />
                  </label>
                </div>
                <button className="button">{t("Add meeting")}</button>
              </form>
              <div className="meeting-editor">
                {groups.data.groups.flatMap((g) =>
                  g.schedule.map((m) => (
                    <form
                      className="inline-form"
                      key={m.id}
                      onSubmit={(e) =>
                        void save(e, "/api/admin/schedule", "POST", {
                          classId: g.id,
                          id: m.id,
                          remove: true,
                        })
                      }
                    >
                      <span>
                        {g.name} · {days[m.weekday]} {m.start_time}–{m.end_time}
                      </span>
                      <button className="text-button danger">
                        {t("Remove")}
                      </button>
                    </form>
                  )),
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </section>
  );
}
