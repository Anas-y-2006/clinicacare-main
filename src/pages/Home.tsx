import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { Button } from "@/components/ui/button";
import heroImg from "@/assets/hero-clinic.jpg";
import {
  ArrowRight,
  Stethoscope,
  Star,
  CalendarCheck,
  UserCheck,
  ShieldCheck,
  Search,
  CalendarDays,
  HeartPulse,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Doctor {
  id: string;
  full_name: string;
  specialty: string | null;
  title: string | null;
  rating: number | null;
  reviews_count: number | null;
  avatar_url: string | null;
  bio: string | null;
}

/* ─── Intersection-Observer hook for scroll-triggered animations ─── */
function useInView(options?: IntersectionObserverInit) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.15, ...options }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return { ref, inView };
}

const Home = () => {
  const nav = useNavigate();
  const { user, role } = useAuth();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);

  const onBook = (id: string) => {
    if (!user) {
      nav("/auth");
      return;
    }
    nav(`/book/${id}`);
  };

  useEffect(() => {
    document.title = "ClinicaCare — Book a clinic appointment online";
    (async () => {
      setLoading(true);
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "doctor");
      const ids = (roles ?? []).map((r) => r.user_id);
      if (!ids.length) {
        setDoctors([]);
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select(
          "id, full_name, specialty, title, rating, reviews_count, avatar_url, bio"
        )
        .in("id", ids)
        .limit(4);
      setDoctors((data ?? []) as Doctor[]);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <main className="flex-1 animate-page-enter">
        {/* ─── Hero ─── */}
        <section className="container grid md:grid-cols-2 gap-12 items-center py-16 md:py-24">
          <div>
            <h1 className="text-5xl md:text-6xl font-extrabold leading-[1.05] text-foreground">
              Clinical excellence
              <br />
              in every click.
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-md">
              Experience seamless healthcare management. Book appointments,
              access records, and connect with top specialists all in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {role !== "doctor" && (
                <Button
                  size="lg"
                  onClick={() => nav(user ? "/doctors" : "/auth")}
                  className="gap-2"
                >
                  Book Appointment <ArrowRight className="h-4 w-4" />
                </Button>
              )}
              <Button size="lg" variant="outline" asChild>
                <a href="#why-us">Learn More</a>
              </Button>
            </div>
          </div>
          <div className="rounded-3xl overflow-hidden shadow-[var(--shadow-elevated)]">
            <img
              src={heroImg}
              alt="ClinicaCare clinic reception"
              width={1280}
              height={960}
              className="w-full h-auto object-cover"
            />
          </div>
        </section>

        {/* ─── Why Choose Us ─── */}
        <WhyChooseUsSection />

        {/* ─── How it Works ─── */}
        <HowItWorksSection />

        {/* ─── Doctors ─── */}
        <section id="specialists" className="container py-16">
          <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold">
                Meet Our Specialists
              </h2>
              <p className="text-muted-foreground mt-2">
                World-class medical professionals dedicated to providing
                exceptional care.
              </p>
            </div>
            <Link
              to="/doctors"
              className="text-primary font-medium inline-flex items-center gap-1"
            >
              View All Doctors <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {loading && (
              <p className="text-muted-foreground col-span-full">
                Loading specialists…
              </p>
            )}
            {!loading && doctors.length === 0 && (
              <p className="text-muted-foreground col-span-full">
                No specialists available yet.
              </p>
            )}
            {doctors.map((d, i) => (
              <article
                key={d.id}
                onClick={() => nav(`/doctor/${d.id}`)}
                style={{ animationDelay: `${i * 90}ms` }}
                className="group card-soft p-4 cursor-pointer opacity-0 animate-fade-up transition-all duration-300 hover:-translate-y-2 hover:shadow-xl"
              >
                <div className="aspect-[4/5] rounded-xl bg-secondary overflow-hidden mb-4 grid place-items-center">
                  {d.avatar_url ? (
                    <img
                      src={d.avatar_url}
                      alt={d.full_name}
                      className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <Stethoscope className="h-10 w-10 text-muted-foreground" />
                  )}
                </div>
                <h3 className="font-semibold">{d.full_name || "Doctor"}</h3>
                <p className="text-sm text-primary">
                  {d.specialty ?? d.title ?? "Specialist"}
                </p>
                <p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1">
                  <Star className="h-3 w-3 fill-warning text-warning" />{" "}
                  {d.rating ?? 5.0} ({d.reviews_count ?? 0}+ reviews)
                </p>
                <div
                  className={`grid ${role !== "doctor" ? "grid-cols-2" : "grid-cols-1"} gap-2 mt-3`}
                >
                  <Button
                    variant="outline"
                    className="group/btn w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      nav(`/doctor/${d.id}`);
                    }}
                  >
                    View Profile
                    <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                  </Button>
                  {role !== "doctor" && (
                    <Button
                      className="w-full"
                      onClick={(e) => {
                        e.stopPropagation();
                        onBook(d.id);
                      }}
                    >
                      Book Visit
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   WHY CHOOSE US — 3 elegant cards with staggered entrance animations
   ═══════════════════════════════════════════════════════════════════════════ */

const whyCards = [
  {
    icon: <CalendarCheck className="h-6 w-6" />,
    title: "Seamless Booking",
    desc: "Schedule appointments in seconds with our intuitive, real-time booking system — no phone calls, no waiting.",
    accent: "from-primary/10 to-primary/5",
    iconBg: "bg-primary/10 text-primary",
  },
  {
    icon: <UserCheck className="h-6 w-6" />,
    title: "Expert Specialists",
    desc: "Connect with board-certified professionals across every discipline, hand-picked for clinical excellence.",
    accent: "from-success/10 to-success/5",
    iconBg: "bg-success/10 text-success",
  },
  {
    icon: <ShieldCheck className="h-6 w-6" />,
    title: "Secure & Private",
    desc: "Your health data is encrypted end-to-end. We meet and exceed industry privacy standards so you stay in control.",
    accent: "from-warning/10 to-warning/5",
    iconBg: "bg-warning/10 text-warning",
  },
];

const WhyChooseUsSection = () => {
  const { ref, inView } = useInView();

  return (
    <section
      id="why-us"
      ref={ref}
      className="relative py-20 overflow-hidden bg-secondary/40"
    >
      {/* Decorative blurred blobs */}
      <div className="pointer-events-none absolute -top-20 -left-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 -right-20 h-72 w-72 rounded-full bg-success/10 blur-3xl" />

      <div className="container relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-primary font-semibold text-sm tracking-widest uppercase mb-2">
            Why Choose Us
          </p>
          <h2 className="text-3xl md:text-4xl font-bold">
            Healthcare, reimagined for you
          </h2>
          <p className="mt-3 text-muted-foreground">
            We combine cutting-edge technology with compassionate care to
            deliver a medical experience you can trust.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {whyCards.map((card, i) => (
            <div
              key={card.title}
              className={`
                group relative rounded-2xl border border-border bg-card p-8
                transition-all duration-500 hover:-translate-y-2
                hover:shadow-[var(--shadow-elevated)]
                ${inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"}
              `}
              style={{
                transitionDelay: inView ? `${i * 150}ms` : "0ms",
              }}
            >
              {/* Gradient top bar */}
              <div
                className={`absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r ${card.accent}`}
              />

              <div
                className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${card.iconBg} mb-5 transition-transform duration-300 group-hover:scale-110`}
              >
                {card.icon}
              </div>
              <h3 className="text-xl font-semibold mb-2">{card.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {card.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ═══════════════════════════════════════════════════════════════════════════
   HOW IT WORKS — Horizontal timeline with glassmorphism cards
   ═══════════════════════════════════════════════════════════════════════════ */

const ICON_SIZE = "3.75rem"; // 60px — used for the circle diameter
const ICON_HALF = "1.875rem"; // half of 60px — vertical center

const steps = [
  {
    step: 1,
    icon: <Search className="h-6 w-6" />,
    title: "Find a Doctor",
    desc: "Browse our curated directory of certified specialists. Filter by specialty, availability, and patient ratings.",
  },
  {
    step: 2,
    icon: <CalendarDays className="h-6 w-6" />,
    title: "Book Appointment",
    desc: "Pick a convenient date & time. Our real-time calendar ensures you get a slot that fits your schedule perfectly.",
  },
  {
    step: 3,
    icon: <HeartPulse className="h-6 w-6" />,
    title: "Get Care",
    desc: "Visit the clinic and receive personalised treatment from your chosen specialist. Your health journey starts here.",
  },
];

const HowItWorksSection = () => {
  const { ref, inView } = useInView();

  return (
    <section
      id="how-it-works"
      ref={ref}
      className="relative py-24 overflow-hidden"
      /*
       * The gradient background is applied as inline style so the
       * glassmorphism blur on the cards has something to show through.
       */
      style={{
        background:
          "linear-gradient(135deg, hsl(205 90% 96%) 0%, hsl(210 40% 98%) 40%, hsl(142 76% 96%) 70%, hsl(205 90% 96%) 100%)",
      }}
    >
      {/* Decorative ambient blobs — give depth behind the glass cards */}
      <div className="pointer-events-none absolute top-10 left-[10%] h-64 w-64 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-10 right-[8%] h-56 w-56 rounded-full bg-success/12 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-80 w-80 rounded-full bg-warning/8 blur-3xl" />

      <div className="container relative z-10">
        {/* Section heading */}
        <div className="text-center max-w-2xl mx-auto mb-20">
          <p className="text-primary font-semibold text-sm tracking-widest uppercase mb-2">
            How it Works
          </p>
          <h2 className="text-3xl md:text-4xl font-bold">
            Three simple steps to better health
          </h2>
          <p className="mt-3 text-muted-foreground">
            From finding the right specialist to walking through the clinic
            door — we've made every step effortless.
          </p>
        </div>

        {/* ── Timeline row ── */}
        <div className="relative flex flex-col md:flex-row items-center md:items-start md:justify-between gap-20 md:gap-6">

          {/*
           * Desktop dashed connector — runs horizontally through the
           * vertical center of the icon circles.
           * top = ICON_HALF (center of 60px icon that is positioned at the card's -top-7)
           * The line starts and ends at the center of the first / last icon.
           */}
          <div
            className="hidden md:block absolute border-t-2 border-dashed border-primary/30"
            style={{
              top: `calc(-${ICON_HALF} + ${ICON_HALF})`,
              /* from center of 1st column to center of 3rd column */
              left: "calc(16.666% + 0.25rem)",
              right: "calc(16.666% + 0.25rem)",
              /* re-position: the icons sit at -top-7 (-1.75rem) of the card
                 wrapper, so the line needs to be at the same Y.
                 card-top offset from row start = 0 (cards start at the top of this flex row)
                 icon center Y = -1.75rem + 60px/2 = -1.75rem + 1.875rem = 0.125rem ≈ top of row
              */
              top: "0.125rem",
            }}
            aria-hidden="true"
          />

          {/* Mobile vertical dashed connector */}
          <div
            className="md:hidden absolute left-1/2 -translate-x-px border-l-2 border-dashed border-primary/30"
            style={{ top: "2.5rem", bottom: "2.5rem" }}
            aria-hidden="true"
          />

          {steps.map((s, i) => (
            <div
              key={s.step}
              className={`
                group relative z-10 w-full md:w-1/3 px-3
                transition-all duration-700 ease-out
                ${inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"}
              `}
              style={{
                transitionDelay: inView ? `${i * 200}ms` : "0ms",
              }}
            >
              {/* ── Card with icon overlapping top border ── */}
              <div className="relative pt-8">
                {/* Floating icon circle — overlaps the card top */}
                <div
                  className="
                    absolute left-1/2 -translate-x-1/2 -top-7 z-20
                    grid place-items-center rounded-full
                    bg-primary text-primary-foreground
                    shadow-lg shadow-primary/30
                    transition-all duration-300
                    group-hover:shadow-xl group-hover:shadow-primary/40
                    group-hover:scale-110
                    ring-4 ring-white/60
                    group-hover:ring-primary/20
                  "
                  style={{ width: ICON_SIZE, height: ICON_SIZE }}
                >
                  {s.icon}
                  {/* Subtle pulse ring */}
                  <span
                    className="absolute inset-0 rounded-full border-2 border-primary/25 animate-ping"
                    style={{
                      animationDuration: "3s",
                      animationDelay: `${i * 0.6}s`,
                    }}
                  />
                </div>

                {/* Glassmorphism card body */}
                <div
                  className="
                    rounded-2xl p-7 pt-10 text-center w-full
                    bg-white/50 backdrop-blur-xl
                    border border-white/30
                    shadow-[0_8px_30px_rgb(0,0,0,0.04)]
                    transition-all duration-300 ease-out
                    group-hover:-translate-y-3
                    group-hover:shadow-[0_20px_50px_rgb(0,0,0,0.10)]
                    group-hover:bg-white/70
                  "
                >
                  <span className="inline-block text-xs font-bold text-primary/60 tracking-widest uppercase mb-2">
                    Step {s.step}
                  </span>
                  <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Home;
