import Link from "next/link";
import styles from "@/views/style/test.module.css";
import { SiteFooter } from "@/views/modules/SiteFooter";
import { SiteHeader } from "@/views/modules/SiteHeader";

export default function ExamMonitorPrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main>
        <article className={`${styles.shell} ${styles.extensionGuide}`}>
          <h1 className={styles.title}>Dallas Exam Monitor privacy</h1>
          <p className={styles.subtitle}>Updated December 11, 2026</p>
          <p>
            Dallas Exam Monitor is an optional Chrome extension for exams at
            games.dallascenter.cc. Its purpose is to let your teacher review
            which browser tabs you use during an active exam.
          </p>
          <section>
            <h2 className={styles.examTitle}>You choose when to share</h2>
            <p>
              Installing the extension does not start sharing. When you open an
              exam, you can choose “Share tab details with my teacher” or
              continue without sharing tab details. You can stop sharing from
              the exam page. Ask your parent or teacher if you need help
              deciding.
            </p>
            <p>
              Without the extension, the exam page still reports whether it is
              visible and whether its window has focus.
            </p>
          </section>
          <section>
            <h2 className={styles.examTitle}>What is shared</h2>
            <p>
              During a linked exam, the extension sends the active browser tab’s
              title, website domain, switch time, and whether the browser has
              focus to the Dallas exam server. Reports are associated with your
              exam attempt so authorized teachers and Dallas administrators can
              see them in the teacher dashboard and activity history.
            </p>
            <p>
              The website field contains the domain, such as example.com. It
              excludes the URL path, query, and fragment. Tab titles can
              themselves contain personal information, including search terms or
              document names. Browser pages and local files receive general
              website labels. The extension cannot identify another app when
              Chrome loses focus.
            </p>
            <p>
              The extension does not read page contents, passwords, form
              answers, camera, microphone, or screen recordings.
            </p>
          </section>
          <section>
            <h2 className={styles.examTitle}>When sharing ends</h2>
            <p>
              Sharing ends when you stop it, submit your exam, close or leave
              the exam page, or reach the exam deadline. A short-lived exam
              token links reports to your active attempt. The server rejects
              reports for completed or expired attempts.
            </p>
          </section>
          <section>
            <h2 className={styles.examTitle}>Storage and access</h2>
            <p>
              The extension temporarily keeps the exam link and unsent reports
              in browser session storage to recover from a dropped connection or
              restarted extension worker. Reports travel to
              games.dallascenter.cc over HTTPS and remain with the protected
              exam record until the school deletes that record. There is no
              automatic deletion schedule for these records.
            </p>
            <p>
              Tab reports are used for the disclosed exam monitoring purpose.
              They are not sold or used for advertising. Use of information
              received through Chrome APIs follows the Chrome Web Store User
              Data Policy, including its Limited Use requirements.
            </p>
          </section>
          <section>
            <h2 className={styles.examTitle}>Questions or deletion requests</h2>
            <p>
              Contact the teacher or Dallas school administrator who gave you
              the exam access code. Give them your exam name and the date you
              took it so they can locate the record. You can also remove the
              extension in Chrome’s extension settings to stop future extension
              use.
            </p>
          </section>
          <Link className={styles.secondaryBtn} href="/test/extension">
            Back to exam helper
          </Link>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
