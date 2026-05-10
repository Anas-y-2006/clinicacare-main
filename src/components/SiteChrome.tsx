import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Menu,
  LayoutGrid,
  User,
  Calendar,
  LogOut,
  ArrowRight,
} from "lucide-react";

/* ─── Helpers ────────────────────────────────────────────────────────────── */

/** Smooth-scroll to a landing-page section from any route. */
const scrollToSection = (
  sectionId: string,
  navigate: ReturnType<typeof useNavigate>,
  pathname: string,
  onDone?: () => void
) => {
  const scroll = () =>
    document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });

  if (pathname !== "/") {
    navigate("/");
    setTimeout(scroll, 350);
  } else {
    scroll();
  }
  onDone?.();
};

/* ─── SiteHeader ─────────────────────────────────────────────────────────── */

export const SiteHeader = () => {
  const { user, role, signOut } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [fullName, setFullName] = useState<string>("");
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setAvatarUrl(null);
      setFullName("");
      return;
    }
    supabase
      .from("profiles")
      .select("avatar_url, full_name")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        setAvatarUrl(data?.avatar_url ?? null);
        setFullName(data?.full_name ?? "");
      });
  }, [user]);

  const dashboardPath =
    role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard";
  const initials = (fullName || user?.email || "U").slice(0, 2).toUpperCase();

  /** Close sheet then navigate. */
  const goTo = (path: string) => {
    setSheetOpen(false);
    nav(path);
  };

  return (
    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur border-b border-border">
      <div className="container flex h-16 items-center justify-between">
        <Logo />

        {/* ── Desktop Nav ── */}
        <nav className="hidden md:flex items-center gap-8 text-sm text-foreground/80">
          <Link to="/doctors" className="hover:text-primary transition-colors">
            Find Doctors
          </Link>
          <button
            onClick={() => scrollToSection("why-us", nav, pathname)}
            className="hover:text-primary transition-colors cursor-pointer bg-transparent border-none p-0 text-sm text-foreground/80"
          >
            Why Us
          </button>
          <button
            onClick={() => scrollToSection("how-it-works", nav, pathname)}
            className="hover:text-primary transition-colors cursor-pointer bg-transparent border-none p-0 text-sm text-foreground/80"
          >
            How it Works
          </button>
        </nav>

        {/* ── Desktop Right ── */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => nav(dashboardPath)}
              >
                <LayoutGrid className="h-4 w-4" />
                Dashboard
              </Button>
              <button
                onClick={() => nav(dashboardPath)}
                className="rounded-full ring-offset-background hover:ring-2 hover:ring-primary/40 transition"
                aria-label="Open dashboard"
              >
                <Avatar className="h-9 w-9">
                  {avatarUrl && (
                    <AvatarImage
                      src={avatarUrl}
                      alt={fullName}
                      className="object-cover"
                    />
                  )}
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
              </button>
              <Button
                variant="outline"
                onClick={async () => {
                  await signOut();
                  nav("/");
                }}
              >
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/auth"
                className="text-sm font-medium hover:text-primary"
              >
                Sign In
              </Link>
              {role !== "doctor" && (
                <Button onClick={() => nav("/auth")}>Book Now</Button>
              )}
            </>
          )}
        </div>

        {/* ── Mobile: avatar + hamburger ── */}
        <div className="md:hidden flex items-center gap-2">
          {/* Small avatar shortcut when logged in */}
          {user && (
            <button
              onClick={() => nav(dashboardPath)}
              className="rounded-full ring-offset-background hover:ring-2 hover:ring-primary/40 transition"
              aria-label="Go to dashboard"
            >
              <Avatar className="h-8 w-8">
                {avatarUrl && (
                  <AvatarImage
                    src={avatarUrl}
                    alt={fullName}
                    className="object-cover"
                  />
                )}
                <AvatarFallback className="text-xs">{initials}</AvatarFallback>
              </Avatar>
            </button>
          )}

          {/*
           * The Sheet is rendered via a Portal so it sits at the document root —
           * completely outside the <header> stacking context. This means it will
           * always overlay the page content correctly regardless of scroll position.
           */}
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>

            {/*
             * side="right" + p-0 + w-72 → full-height slide-in panel.
             * SheetContent already provides its own accessible close button (X)
             * in the top-right corner via the built-in SheetPrimitive.Close, so
             * we do NOT add a second manual one here.
             */}
            <SheetContent side="right" className="w-72 p-0 flex flex-col">
              {/* Panel header */}
              <div className="flex items-center px-5 pt-5 pb-4 border-b border-border">
                <Logo />
              </div>

              {/* Nav links — flex-1 so it fills available height */}
              <nav className="flex-1 overflow-y-auto flex flex-col gap-1 px-4 py-4">
                {/* Public links */}
                <MobileNavBtn
                  label="Find Doctors"
                  onClick={() => goTo("/doctors")}
                />
                <MobileNavBtn
                  label="Why Us"
                  onClick={() =>
                    scrollToSection("why-us", nav, pathname, () =>
                      setSheetOpen(false)
                    )
                  }
                />
                <MobileNavBtn
                  label="How it Works"
                  onClick={() =>
                    scrollToSection("how-it-works", nav, pathname, () =>
                      setSheetOpen(false)
                    )
                  }
                />

                {/* ── Role-based account links ── */}
                {user && (
                  <>
                    <div className="h-px bg-border my-3" />
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1">
                      Account
                    </p>

                    {/* Dashboard — shown to ALL logged-in users */}
                    <MobileNavLink
                      icon={<LayoutGrid className="h-4 w-4" />}
                      label="Dashboard"
                      onClick={() => goTo(dashboardPath)}
                    />

                    {/* Profile + Schedule — shown ONLY to Doctors */}
                    {role === "doctor" && (
                      <>
                        <MobileNavLink
                          icon={<User className="h-4 w-4" />}
                          label="Profile"
                          // Doctors manage their profile in the internal settings page,
                          // NOT the public /doctor/:id profile route.
                          onClick={() => goTo("/doctor/settings")}
                        />
                        <MobileNavLink
                          icon={<Calendar className="h-4 w-4" />}
                          label="Schedule"
                          onClick={() => goTo("/doctor/schedule")}
                        />
                      </>
                    )}
                  </>
                )}
              </nav>

              {/* Bottom CTA */}
              <div className="px-4 py-5 border-t border-border space-y-2">
                {user ? (
                  <Button
                    variant="outline"
                    className="w-full gap-2"
                    onClick={async () => {
                      setSheetOpen(false);
                      await signOut();
                      nav("/");
                    }}
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </Button>
                ) : (
                  <Button
                    className="w-full gap-2"
                    onClick={() => goTo("/auth")}
                  >
                    Sign In <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

/* ─── Mobile menu sub-components ─────────────────────────────────────────── */

/** Plain text nav button (public links). */
const MobileNavBtn = ({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-foreground/80 hover:bg-secondary transition-colors text-left w-full"
  >
    {label}
  </button>
);

/** Icon + label nav button (account links). */
const MobileNavLink = ({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-foreground/80 hover:bg-primary-soft hover:text-primary transition-colors text-left w-full"
  >
    {icon}
    {label}
  </button>
);

/* ─── SiteFooter ──────────────────────────────────────────────────────────── */

export const SiteFooter = () => (
  <footer className="border-t border-border mt-16">
    <div className="container py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
      <Logo />
      <div className="flex gap-6">
        <a href="#" className="hover:text-primary">Terms</a>
        <a href="#" className="hover:text-primary">Privacy</a>
        <a href="#" className="hover:text-primary">Support</a>
        <a href="#" className="hover:text-primary">Contact</a>
      </div>
      <p>
        © {new Date().getFullYear()} ClinicaCare Medical Group. Clinical
        excellence in every click.
      </p>
    </div>
  </footer>
);
