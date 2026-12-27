import { Link, Outlet, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  History,
  Sparkles,
  Gift,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  ArrowUpRight,
} from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "./account-access";
import { Brand } from "./public-layout";
import { memberQuery } from "@/lib/member.queries";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription, SheetTrigger } from "./ui/sheet";
const links = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/history", label: "Answer history", icon: History },
  { to: "/practice", label: "Test", icon: Sparkles },
  { to: "/refer", label: "Refer & earn", icon: Gift },
  { to: "/usage", label: "Usage", icon: BarChart3 },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;
export function useMember() {
  const { user } = useAccount();
  return useSuspenseQuery(memberQuery(user?.id ?? "")).data;
}
export function MemberLayout() {
  const member = useMember();
  const { user } = useAccount();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.documentElement.dataset["siteTheme"] = member.profile.theme;
  }, [member.profile.theme]);
  async function logout() {
    await client.cancelQueries();
    client.clear();
    await supabase.auth.signOut();
    document.documentElement.dataset["siteTheme"] = "light";
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="min-h-screen text-foreground">
      <div className="member-content">
        <header className="member-topbar">
          <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-5 sm:px-8">
            <div className="min-w-0">
              <Brand />
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden rounded-full bg-primary/8 px-4 py-2 text-xs font-medium text-primary sm:block">
                {member.stats.unlimited ? "Unlimited" : member.stats.remaining} answers available
              </span>
              <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="gap-2 rounded-full">
                    <Menu size={17} />
                    Menu
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="flex flex-col bg-card">
                  <SheetTitle>Your study space</SheetTitle>
                  <SheetDescription>
                    {member.profile.display_name}, make every question count.
                  </SheetDescription>
                  <nav aria-label="Member navigation" className="mt-6 grid gap-2">
                    {links.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setOpen(false)}
                        className="member-link"
                        activeProps={{ className: "member-link active" }}
                      >
                        <item.icon size={19} />
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                  <div className="mt-auto rounded-2xl bg-secondary p-5">
                    <p className="text-sm font-semibold">A little more room to learn.</p>
                    <Link
                      to="/billing"
                      onClick={() => setOpen(false)}
                      className="mt-3 flex items-center gap-2 text-sm text-primary"
                    >
                      Explore plans <ArrowUpRight size={16} />
                    </Link>
                  </div>
                  <Button variant="ghost" className="justify-start" onClick={logout}>
                    <LogOut size={17} />
                    Sign out
                  </Button>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </header>
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-6 sm:px-8">
          <span className="text-xs text-muted-foreground">YOUR PERSONAL LEARNING SPACE</span>
          <span className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="grid size-8 place-items-center rounded-full bg-accent font-semibold text-primary">
              {member.profile.display_name.slice(0, 2).toUpperCase()}
            </span>
            {member.profile.display_name}
          </span>
        </div>
        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </main>
        <footer className="mx-auto flex max-w-6xl flex-wrap gap-5 border-t border-border px-8 py-6 text-xs text-muted-foreground">
          <Link to="/about">About</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/contacts">Contacts</Link>
        </footer>
      </div>
    </div>
  );
}
export function MemberIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-8">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">{description}</p>
    </div>
  );
}
export function MemberError({ reset }: { reset: () => void }) {
  const router = useRouter();
  return (
    <div className="p-8">
      <h1 className="font-display text-xl">Your study space couldn’t be loaded.</h1>
      <p className="mt-3 text-muted-foreground">Please retry, or return home.</p>
      <Button
        className="mt-5"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
      <Link to="/" className="ml-5 text-sm underline">
        Home
      </Link>
    </div>
  );
}
