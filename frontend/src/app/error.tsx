"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="workspace gate">
      <h1>Unable to open this page.</h1>
      <p>Please try again.</p>
      <button className="button" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
