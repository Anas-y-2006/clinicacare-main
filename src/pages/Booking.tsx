import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SiteHeader } from "@/components/SiteChrome";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Sun, Stethoscope } from "lucide-react";
import { format, isSameDay, parseISO, addMonths, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isBefore, startOfDay } from "date-fns";

interface Slot {
  id: string;
  starts_at: string;
  ends_at: string;
  is_available: boolean;
}
interface Doctor {
  id: string;
  full_name: string;
  specialty: string | null;
  avatar_url: string | null;
}

const Booking = () => {
  const { doctorId } = useParams();
  const nav = useNavigate();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [month, setMonth] = useState<Date>(startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [concern, setConcern] = useState("");

  useEffect(() => {
    document.title = "Book an Appointment — ClinicaCare";
    if (!doctorId) return;
    (async () => {
      const { data: d } = await supabase.from("profiles").select("id, full_name, specialty, avatar_url").eq("id", doctorId).maybeSingle();
      setDoctor(d as Doctor);
      const { data: s } = await supabase.from("availability_slots")
        .select("*").eq("doctor_id", doctorId).order("starts_at");
      setSlots((s ?? []) as Slot[]);
      // Pre-fill from profile
      const { data: u } = await supabase.auth.getUser();
      if (u.user) {
        const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", u.user.id).maybeSingle();
        if (prof?.full_name) setFullName(prof.full_name);
      }
    })();
  }, [doctorId]);

  /* ── Filter out past slots so patients cannot see or book expired times ── */
  const futureSlots = useMemo(
    () => slots.filter((s) => new Date(s.starts_at) > new Date()),
    [slots]
  );

  const daySlots = useMemo(
    () => futureSlots.filter((s) => isSameDay(parseISO(s.starts_at), selectedDate)),
    [futureSlots, selectedDate]
  );
  const morning = daySlots.filter((s) => parseISO(s.starts_at).getHours() < 12);
  const afternoon = daySlots.filter((s) => parseISO(s.starts_at).getHours() >= 12);

  const monthDays = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const leadingBlanks = getDay(startOfMonth(month));
  /* Only show date indicators for dates that still have future slots */
  const datesWithSlots = new Set(futureSlots.map((s) => format(parseISO(s.starts_at), "yyyy-MM-dd")));

  const openForm = () => {
    if (!selectedSlot) return;
    setFormOpen(true);
  };

  const confirm = async () => {
    if (!selectedSlot || !doctorId) return;
    if (!fullName.trim() || !phone.trim()) {
      toast.error("Please enter your name and phone number.");
      return;
    }
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) {
      setBusy(false);
      return toast.error("You must be signed in to book.");
    }

    // Double-check slot hasn't expired between page load and confirm
    const slot = slots.find((s) => s.id === selectedSlot)!;
    if (new Date(slot.starts_at) <= new Date()) {
      setBusy(false);
      return toast.error("This time slot has already passed. Please choose another.");
    }

    // Overlap check: any pending/accepted appointment for this patient whose slot overlaps with the chosen slot's time range
    const { data: existing, error: exErr } = await supabase
      .from("appointments")
      .select("id, slot:availability_slots!inner(starts_at, ends_at)")
      .eq("patient_id", u.user.id)
      .in("status", ["pending", "accepted"])
      .lt("slot.starts_at", slot.ends_at)
      .gt("slot.ends_at", slot.starts_at);

    if (exErr) {
      setBusy(false);
      return toast.error(exErr.message);
    }
    if (existing && existing.length > 0) {
      setBusy(false);
      return toast.error("You already have an appointment booked at this time.");
    }

    const { error } = await supabase.from("appointments").insert({
      patient_id: u.user.id,
      doctor_id: doctorId,
      slot_id: selectedSlot,
      appointment_type: "Consultation",
      patient_name: fullName.trim(),
      patient_phone: phone.trim(),
      concern: concern.trim() || null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setFormOpen(false);
    toast.success("Your appointment request has been sent. Waiting for doctor approval.");
    nav("/patient/dashboard");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-soft/30 to-background">
      <SiteHeader />
      <main className="container py-8">
        <h1 className="text-4xl font-bold">Book an Appointment</h1>
        <p className="text-muted-foreground mt-2 max-w-2xl">
          Select your preferred date and time to schedule a consultation. Our medical clean scheduling ensures a seamless experience.
        </p>

        <div className="grid lg:grid-cols-2 gap-6 mt-10">
          {/* Doctor + Calendar */}
          <div className="space-y-6">
            <div className="card-soft p-5 flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-secondary grid place-items-center overflow-hidden">
                {doctor?.avatar_url ? (
                  <img src={doctor.avatar_url} alt="" className="w-full h-full object-cover" />
                ) : (
                  <Stethoscope className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div>
                <h2 className="text-2xl font-bold">{doctor?.full_name ?? "Doctor"}</h2>
                <p className="text-primary text-sm inline-flex items-center gap-1">
                  <Stethoscope className="h-3 w-3" /> {doctor?.specialty ?? "Specialist"}
                </p>
              </div>
            </div>

            <div className="card-soft p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">Select Date</h3>
                <div className="flex items-center gap-3">
                  <button onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="h-4 w-4" /></button>
                  <span className="text-sm font-medium">{format(month, "MMMM yyyy")}</span>
                  <button onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-xs text-muted-foreground text-center mb-2">
                {["SU","MO","TU","WE","TH","FR","SA"].map((d) => <div key={d}>{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: leadingBlanks }).map((_, i) => <div key={`b${i}`} />)}
                {monthDays.map((day) => {
                  const has = datesWithSlots.has(format(day, "yyyy-MM-dd"));
                  const past = isBefore(day, startOfDay(new Date()));
                  const sel = isSameDay(day, selectedDate);
                  return (
                    <button key={day.toISOString()} disabled={past}
                      onClick={() => setSelectedDate(day)}
                      className={`h-10 rounded-full text-sm transition relative
                        ${sel ? "bg-primary text-primary-foreground font-semibold" : ""}
                        ${!sel && has ? "ring-1 ring-primary/40 text-primary" : ""}
                        ${past ? "text-muted-foreground/40" : "hover:bg-secondary"}`}>
                      {format(day, "d")}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-4 mt-4 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary"/>Selected</span>
                <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-primary/30"/>Available</span>
              </div>
            </div>
          </div>

          {/* Available times */}
          <div className="card-soft p-6 flex flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-2xl font-bold">Available Times</h3>
                <p className="text-sm text-muted-foreground">{format(selectedDate, "EEEE, MMMM d, yyyy")}</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm">
                <Switch checked={onlyAvailable} onCheckedChange={setOnlyAvailable} />
                Only available slots
              </label>
            </div>

            <SlotGroup label="Morning" slots={morning} onlyAvailable={onlyAvailable} selected={selectedSlot} onSelect={setSelectedSlot} />
            <SlotGroup label="Afternoon" slots={afternoon} onlyAvailable={onlyAvailable} selected={selectedSlot} onSelect={setSelectedSlot} />

            {daySlots.length === 0 && (
              <p className="text-sm text-muted-foreground mt-6">No slots offered on this date.</p>
            )}

            <div className="mt-auto pt-6 border-t border-border flex items-center justify-between flex-wrap gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Selected Appointment</p>
                <p className="text-sm font-medium inline-flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-primary" />
                  {selectedSlot
                    ? format(parseISO(slots.find((s) => s.id === selectedSlot)!.starts_at), "MMM d, yyyy 'at' hh:mm a")
                    : "Pick a time"}
                </p>
              </div>
              <Button size="lg" onClick={openForm} disabled={!selectedSlot} className="gap-2">
                Continue
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm your details</DialogTitle>
            <DialogDescription>
              Please share a few details so the doctor can prepare for your visit.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="full_name">Full Name</Label>
              <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 123 4567" className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="concern">Briefly describe your concern (optional)</Label>
              <Textarea id="concern" value={concern} onChange={(e) => setConcern(e.target.value)} rows={3} className="mt-1.5" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={busy}>Back</Button>
            <Button onClick={confirm} disabled={busy}>{busy ? "Booking..." : "Confirm Booking"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const SlotGroup = ({ label, slots, onlyAvailable, selected, onSelect }: {
  label: string; slots: Slot[]; onlyAvailable: boolean; selected: string | null; onSelect: (id: string) => void;
}) => {
  const visible = onlyAvailable ? slots.filter((s) => s.is_available) : slots;
  if (visible.length === 0 && onlyAvailable) return null;
  return (
    <div className="mt-6">
      <h4 className="text-sm font-medium inline-flex items-center gap-1.5 text-muted-foreground">
        <Sun className="h-3.5 w-3.5" /> {label}
      </h4>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
        {visible.map((s) => {
          const isSel = selected === s.id;
          return (
            <button key={s.id} disabled={!s.is_available}
              onClick={() => onSelect(s.id)}
              className={`py-2.5 rounded-xl border text-sm font-medium transition
                ${isSel ? "border-primary bg-primary-soft text-primary" : "border-border hover:border-primary/40"}
                ${!s.is_available ? "opacity-40 cursor-not-allowed" : ""}`}>
              {format(parseISO(s.starts_at), "hh:mm a")}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default Booking;
