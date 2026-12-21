import { Dashboard } from "./components/Dashboard";
import { PageShell } from "@/views/modules/PageShell";
export default function Page() {
  return (
    <PageShell>
      <Dashboard admin />
    </PageShell>
  );
}
