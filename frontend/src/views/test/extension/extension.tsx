"use client";
import Link from "next/link";
import { AccessGate } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { useResource } from "@/graphql/useResource";

import styles from "@/views/style/test.module.css";
import { SiteFooter } from "@/views/modules/SiteFooter";
import { SiteHeader } from "@/views/modules/SiteHeader";

function ExamExtensionPage() {
  const { session } = useAccount();
  const { data } = useResource<any>("/api/capabilities", { storeUrl: null });
  const isStaff = session?.role === "teacher" || session?.role === "admin";
  const storeUrl = data.storeUrl;

  return (
    <>
      <main>
        <div className={styles.shell}>
          <section className={styles.extensionGuide}>
            <h1 className={styles.title}>
              {isStaff ? "Exam monitoring" : "Ready for your exam"}
            </h1>
            <p className={styles.subtitle}>
              {isStaff
                ? "Every exam automatically reports tab visibility and window focus. The optional extension adds tab titles and website domains."
                : "Open your exam and press Start exam. Your teacher can see when you leave the exam page and when you return."}
            </p>
            <Link className={styles.primaryBtn} href="/test">
              {isStaff ? "Open exams" : "Go to my exams"}
            </Link>

            {isStaff ? (
              <>
                <div className={styles.extensionOptions}>
                  <section>
                    <h2 className={styles.examTitle}>Personal computers</h2>
                    <p className={styles.examDesc}>
                      A parent or teacher can install the extension from the
                      Chrome Web Store with Add to Chrome.
                    </p>
                    {storeUrl ? (
                      <a
                        className={styles.secondaryBtn}
                        href={storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Add to Chrome
                      </a>
                    ) : (
                      <p className={styles.examDesc}>
                        The store button becomes available after the extension
                        is published.
                      </p>
                    )}
                  </section>
                  <section>
                    <h2 className={styles.examTitle}>School-managed Chrome</h2>
                    <p className={styles.examDesc}>
                      Your school administrator can install the extension
                      automatically for managed student accounts or browsers.
                    </p>
                    <a
                      className={styles.monitorLink}
                      href="https://support.google.com/chrome/a/answer/6306504?hl=en"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Google’s administrator instructions
                    </a>
                  </section>
                </div>
                <details className={styles.extensionTesting}>
                  <summary>Local testing for teachers and developers</summary>
                  <a
                    className={styles.secondaryBtn}
                    href="/downloads/dallas-exam-monitor.zip"
                    download
                  >
                    Download test extension
                  </a>
                  <ol>
                    <li>Unzip the extension download.</li>
                    <li>
                      Open <code>chrome://extensions</code> in Chrome and enable
                      Developer mode.
                    </li>
                    <li>
                      Choose <strong>Load unpacked</strong> and select the
                      folder containing <code>manifest.json</code>.
                    </li>
                    <li>
                      For an Incognito test, open the extension’s{" "}
                      <strong>Details</strong> and enable{" "}
                      <strong>Allow in Incognito</strong>.
                    </li>
                    <li>
                      Refresh the exam page and resume the paper. A connected
                      extension shows{" "}
                      <strong>Tab details shared with your teacher</strong>.
                    </li>
                  </ol>
                </details>
                <Link className={styles.secondaryBtn} href="/test/dashboard">
                  Open Testing dashboard
                </Link>
              </>
            ) : storeUrl ? (
              <div>
                <p className={styles.examDesc}>
                  If your teacher asks you to add the exam helper, ask a parent
                  or teacher to help you.
                </p>
                <a
                  className={styles.secondaryBtn}
                  href={storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Add exam helper to Chrome
                </a>
              </div>
            ) : null}
            <Link className={styles.monitorLink} href="/test/extension/privacy">
              Exam helper privacy
            </Link>
          </section>
        </div>
      </main>
    </>
  );
}

export default function Page() {
  return (
    <>
      <SiteHeader />
      <AccessGate>
        <ExamExtensionPage />
      </AccessGate>
      <SiteFooter />
    </>
  );
}
