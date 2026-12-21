import type { Metadata } from "next";
// Establish Tailwind's layer order before importing any view styles.
import "../styles/globals.css";
import "../styles/workspace.css";
import "../styles/mvc-preserved.css";
import "../styles/mvc-adaptations.css";
import { AccountProvider } from "@/views/components/AccountProvider";
import { ExamModeProvider } from "@/views/test/ExamModeProvider";
export const metadata: Metadata = {
  title: "Dallas Center",
  description: "English practice, games and your classroom.",
  icons: { icon: "/branding/favicon.png" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <ExamModeProvider>
          <AccountProvider>{children}</AccountProvider>
        </ExamModeProvider>
      </body>
    </html>
  );
}
