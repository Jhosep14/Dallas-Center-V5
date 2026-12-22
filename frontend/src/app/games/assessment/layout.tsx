import type { ReactNode } from "react";
import { AccessGate } from "@/views/components/AccessGate";

export default function AssessmentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AccessGate roles={["admin"]}>{children}</AccessGate>;
}
