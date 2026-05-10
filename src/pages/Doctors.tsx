import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Star, Stethoscope, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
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

const Doctors = () => {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const nav = useNavigate();
  const { user, role } = useAuth();
  const onBook = (id: string) => {
    if (!user) {
      nav("/auth");
      return;
    }
    nav(`/book/${id}`);
  };

  useEffect(() => {
    document.title = "Find Doctors — ClinicaCare";
    (async () => {
      setLoading(true);
      const { data: roles } = await supabase.from("user_roles").select("user_id").eq("role", "doctor");
      const ids = (roles ?? []).map((r) => r.user_id);
      if (!ids.length) {
        setDoctors([]);
        setLoading(false);
        return;
      }
      const { data } = await supabase.from("profiles")
        .select("id, full_name, specialty, title, rating, reviews_count, avatar_url, bio")
        .in("id", ids);
      setDoctors((data ?? []) as Doctor[]);
      setLoading(false);
    })();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="container py-12 flex-1 animate-page-enter">
        <h1 className="text-4xl font-bold">Find Doctors</h1>
        <p className="text-muted-foreground mt-2">Browse our specialists and book a visit.</p>

        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {loading && (
            <p className="text-muted-foreground col-span-full">Loading doctors…</p>
          )}
          {!loading && doctors.length === 0 && (
            <p className="text-muted-foreground col-span-full">No doctors available yet.</p>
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
                  <img src={d.avatar_url} alt={d.full_name} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" />
                ) : (
                  <Stethoscope className="h-10 w-10 text-muted-foreground" />
                )}
              </div>
              <h3 className="font-semibold">{d.full_name || "Doctor"}</h3>
              <p className="text-sm text-primary">{d.specialty ?? d.title ?? "Specialist"}</p>
              <p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1">
                <Star className="h-3 w-3 fill-warning text-warning" /> {d.rating ?? 5.0} ({d.reviews_count ?? 0}+ reviews)
              </p>
              <div className={`grid ${role !== "doctor" ? "grid-cols-2" : "grid-cols-1"} gap-2 mt-3`}>
                <Button
                  variant="outline"
                  className="group/btn w-full"
                  onClick={(e) => { e.stopPropagation(); nav(`/doctor/${d.id}`); }}
                >
                  View Profile
                  <ArrowRight className="h-4 w-4 transition-transform group-hover/btn:translate-x-1" />
                </Button>
                {role !== "doctor" && (
                  <Button
                    className="w-full"
                    onClick={(e) => { e.stopPropagation(); onBook(d.id); }}
                  >
                    Book Visit
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default Doctors;
