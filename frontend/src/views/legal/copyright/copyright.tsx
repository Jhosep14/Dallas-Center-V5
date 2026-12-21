import { PageShell } from "@/views/modules/PageShell";
import { LegalPage } from "@/views/legal/components/LegalPage";
export default function Page() {
  return (
    <PageShell>
      <LegalPage page="copyright" />
    </PageShell>
  );
}
