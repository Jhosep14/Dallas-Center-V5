"use client";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "@/views/components/AccountProvider";
const titles = {
  copyright: ["Copyright", "Copyright"],
  terms: ["Términos de servicio", "Terms of Service"],
  privacy: ["Política de privacidad", "Privacy Policy"],
};
export function LegalPage({ page }: { page: keyof typeof titles }) {
  const { locale } = useAccount();
  return (
    <div className="mvc-scope mvc-page">
      <main className={m("wrap pt-16 pb-24 min-h-[50vh]")}>
        <h1 className={m("page-title")}>
          {titles[page][locale === "es" ? 0 : 1]}
        </h1>
      </main>
    </div>
  );
}
