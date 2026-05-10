import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Star, Stethoscope, ArrowLeft } from "lucide-react";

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

const DoctorProfile = () => {
  const { doctorId } = useParams();
  const nav = useNavigate();
  const { user, role } = useAuth();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!doctorId) return;
    document.title = "Doctor Profile — ClinicaCare";
    (async () => {
      setLoading(true);
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("user_id", doctorId)
        .eq("role", "doctor")
        .maybeSingle();
      if (!roleRow) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, specialty, title, rating, reviews_count, avatar_url, bio")
        .eq("id", doctorId)
        .maybeSingle();
      setDoctor((data as Doctor) ?? null);
      setLoading(false);
    })();
  }, [doctorId]);

  const onBook = () => {
    if (!user) return nav("/auth");
    nav(`/book/${doctorId}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="container py-12 flex-1 animate-page-enter">
        <button onClick={() => nav(-1)} className="text-sm text-muted-foreground hover:text-primary inline-flex items-center gap-1 mb-6">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        {loading && <p className="text-muted-foreground">Loading…</p>}
        {!loading && notFound && <p className="text-muted-foreground">Doctor not found.</p>}
        {!loading && doctor && (
          <div className="grid md:grid-cols-[280px_1fr] gap-10">
            <div>
              <div className="aspect-square w-full rounded-2xl bg-secondary overflow-hidden grid place-items-center">
                {doctor.avatar_url ? (
                  <img src={doctor.avatar_url} alt={doctor.full_name} className="w-full h-full object-cover object-center" />
                ) : (
                  <Stethoscope className="h-16 w-16 text-muted-foreground" />
                )}
              </div>
            </div>
            <div>
              <h1 className="text-4xl font-bold">{doctor.full_name || "Doctor"}</h1>
              <p className="text-primary mt-1 text-lg">{doctor.specialty ?? doctor.title ?? "Specialist"}</p>
              <p className="text-sm text-muted-foreground mt-2 inline-flex items-center gap-1">
                <Star className="h-4 w-4 fill-warning text-warning" /> {doctor.rating ?? 5.0} ({doctor.reviews_count ?? 0}+ reviews)
              </p>
              <div className="mt-6">
                <h2 className="font-semibold mb-2">About</h2>
                <p className="text-muted-foreground whitespace-pre-line leading-relaxed">
                  {doctor.bio || "This doctor hasn't added a bio yet."}
                </p>
              </div>
              {role !== "doctor" && (
                <Button size="lg" className="mt-8" onClick={onBook}>Book Appointment</Button>
              )}
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
};

export default DoctorProfile;
