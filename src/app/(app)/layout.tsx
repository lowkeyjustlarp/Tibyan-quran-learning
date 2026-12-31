import { AppShell } from "@/components/AppShell";
import { RequireLearner } from "@/components/RequireLearner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireLearner>
      <AppShell>{children}</AppShell>
    </RequireLearner>
  );
}
