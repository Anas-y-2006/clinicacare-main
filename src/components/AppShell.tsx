import { ReactNode, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/contexts/AuthContext";
import { LayoutGrid, Calendar, BookOpen, Plus, LogOut, Menu, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

interface Item { to: string; icon: ReactNode; label: string }

const SidebarInner = ({
  items, ctaLabel, ctaTo, userName, userSub, onNavigate,
}: {
  items: Item[]; ctaLabel: string; ctaTo: string; userName: string; userSub: string; onNavigate?: () => void;
}) => {
  const { signOut } = useAuth();
  const nav = useNavigate();
  return (
    <div className="flex flex-col h-full p-5">
      <Logo />
      <div className="mt-6 flex items-center gap-3 pb-5 border-b border-border">
        <div className="h-10 w-10 rounded-full bg-primary-soft text-primary grid place-items-center font-semibold">
          {userName.split(" ").map((p) => p[0]).slice(0, 2).join("") || "U"}
        </div>
        <div>
          <p className="font-semibold text-sm">{userName || "User"}</p>
          <p className="text-xs text-muted-foreground">{userSub}</p>
        </div>
      </div>
      <nav className="mt-4 space-y-1 flex-1">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition
              ${isActive ? "bg-primary-soft text-primary" : "text-foreground/80 hover:bg-secondary"}`}>
            {i.icon} {i.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-2">
        <Button variant="ghost" className="w-full justify-start gap-2"
          onClick={async () => { await signOut(); nav("/"); onNavigate?.(); }}>
          <LogOut className="h-4 w-4" /> Sign Out
        </Button>
        <Button className="w-full gap-2" onClick={() => { nav(ctaTo); onNavigate?.(); }}>
          <Plus className="h-4 w-4" /> {ctaLabel}
        </Button>
      </div>
    </div>
  );
};

export const AppShell = ({
  items, children, ctaLabel, ctaTo, userName, userSub,
}: {
  items: Item[]; children: ReactNode; ctaLabel: string; ctaTo: string; userName: string; userSub: string;
}) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen md:flex bg-secondary/30">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 bg-card border-r border-border flex-col sticky top-0 h-screen">
        <SidebarInner items={items} ctaLabel={ctaLabel} ctaTo={ctaTo} userName={userName} userSub={userSub} />
      </aside>

      {/* Mobile header */}
      <header className="md:hidden sticky top-0 z-40 flex items-center justify-between bg-card border-b border-border px-4 h-14">
        <Logo />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-72">
            <SidebarInner items={items} ctaLabel={ctaLabel} ctaTo={ctaTo} userName={userName} userSub={userSub}
              onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </header>

      <main className="flex-1 p-4 md:p-8 overflow-x-hidden min-w-0">{children}</main>
    </div>
  );
};

export const patientNav: Item[] = [
  { to: "/patient/dashboard", icon: <LayoutGrid className="h-4 w-4" />, label: "Dashboard" },
  { to: "/doctors", icon: <BookOpen className="h-4 w-4" />, label: "Find Doctors" },
];

export const doctorNav: Item[] = [
  { to: "/doctor/dashboard", icon: <LayoutGrid className="h-4 w-4" />, label: "Dashboard" },
  { to: "/doctor/schedule", icon: <Calendar className="h-4 w-4" />, label: "Schedule" },
  { to: "/doctor/settings", icon: <Settings className="h-4 w-4" />, label: "My Profile" },
];
