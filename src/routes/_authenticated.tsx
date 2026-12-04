import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FileText, FolderOpen, LogOut, Users, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id, email: data.user.email ?? "" };
  },
  component: AppLayout,
});

const tabs = [
  { to: "/log", label: "Log", icon: Zap },
  { to: "/students", label: "Students", icon: Users },
  { to: "/invoices", label: "Invoices", icon: FileText },
  { to: "/vault", label: "Vault", icon: FolderOpen },
] as const;

function AppLayout() {
  const qc = useQueryClient();
  const { email } = Route.useRouteContext();

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/90 px-4 backdrop-blur">
        <Link to="/log" className="flex items-center gap-2 text-lg font-semibold">
          <span className="grid size-7 place-items-center rounded bg-primary text-sm font-bold text-primary-foreground">
            T
          </span>
          TutorFlow
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {tabs.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground font-medium" }}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <Button
          type="button" variant="ghost" size="icon" title={`Sign out ${email}`}
          onClick={async () => { await supabase.auth.signOut(); qc.clear(); }}
          className="text-muted-foreground" aria-label="Sign out"
        >
          <LogOut className="size-4" />
        </Button>
      </header>
      <main className="flex-1 px-5 pb-28 pt-8 sm:px-10 sm:pb-10 sm:pt-10">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <div className="mx-auto grid max-w-5xl grid-cols-4">
          {tabs.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] text-muted-foreground"
              activeProps={{ className: "text-foreground font-semibold" }}
            >
              <t.icon className="size-5" />
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
