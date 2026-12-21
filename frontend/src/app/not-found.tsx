import Link from "next/link";
export default function NotFound() {
  return (
    <main className="workspace gate">
      <h1>Page not found.</h1>
      <p>This page is not available.</p>
      <Link className="button" href="/">
        Go home
      </Link>
    </main>
  );
}
