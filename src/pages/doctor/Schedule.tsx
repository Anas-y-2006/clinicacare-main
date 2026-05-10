import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, doctorNav } from "@/components/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, parseISO, addDays, startOfDay, isBefore, isSameDay } from "date-fns";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Trash2, Plus } from "lucide-react";

interface Slot { id: string; starts_at: string; ends_at: string; is_available: boolean }

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const MINUTES = ["00", "15", "30", "45"];
const DURATIONS = [15, 20, 30, 45, 60];

const Schedule = () => {
  const { user } = useAuth();
  const today = startOfDay(new Date());
  const [day, setDay] = useState(today);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [hour, setHour] = useState("09");
  const [minute, setMinute] = useState("00");
  const [meridiem, setMeridiem] = useState<"AM" | "PM">("AM");
  const [duration, setDuration] = useState(30);
  const [profile, setProfile] = useState<{ full_name: string; specialty: string | null } | null>(null);

  const isPastDay = isBefore(day, today);

  const to24Hour = (h: string, m: string, mer: "AM" | "PM") => {
    let hh = parseInt(h, 10) % 12;
    if (mer === "PM") hh += 12;
    return { h: hh, m: parseInt(m, 10) };
  };

  const load = async () => {
    if (!user) return;
    const { data: p } = await supabase.from("profiles").select("full_name, specialty").eq("id", user.id).maybeSingle();
    setProfile(p as any);
    const start = new Date(day); start.setHours(0,0,0,0);
    const end = new Date(day); end.setHours(23,59,59,999);
    const { data } = await supabase.from("availability_slots")
      .select("*").eq("doctor_id", user.id)
      .gte("starts_at", start.toISOString()).lte("starts_at", end.toISOString())
      .order("starts_at");
    setSlots((data ?? []) as Slot[]);
  };

  useEffect(() => { document.title = "Schedule — ClinicaCare"; load(); }, [user, day]);

  const goPrev = () => {
    const next = addDays(day, -1);
    if (isBefore(next, today)) return;
    setDay(next);
  };

  const addSlot = async () => {
    if (!user) return;
    const { h, m } = to24Hour(hour, minute, meridiem);
    const start = new Date(day); start.setHours(h, m, 0, 0);
    if (isBefore(start, new Date())) {
      return toast.error("You can't add a slot in the past.");
    }
    const end = new Date(start.getTime() + duration * 60000);

    // Overlap check: any existing slot for this doctor where existing.starts_at < new.end AND existing.ends_at > new.start
    const { data: overlaps, error: ovErr } = await supabase
      .from("availability_slots")
      .select("id")
      .eq("doctor_id", user.id)
      .lt("starts_at", end.toISOString())
      .gt("ends_at", start.toISOString());
    if (ovErr) return toast.error(ovErr.message);
    if (overlaps && overlaps.length > 0) {
      return toast.error("Time slots cannot overlap.");
    }

    const { error } = await supabase.from("availability_slots").insert({
      doctor_id: user.id, starts_at: start.toISOString(), ends_at: end.toISOString(),
    });
    if (error) {
      if (error.code === "23505") {
        return toast.error("A slot already exists at that time. Pick a different time.");
      }
      return toast.error(error.message);
    }
    toast.success("Slot added");
    load();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from("availability_slots").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Slot removed");
    load();
  };

  return (
    <AppShell items={doctorNav} ctaLabel="View Dashboard" ctaTo="/doctor/dashboard"
      userName={profile?.full_name || user?.email || "Doctor"} userSub={profile?.specialty ?? "Doctor"}>
      <div className="animate-page-enter">
      <h1 className="text-4xl font-bold">Schedule</h1>
      <p className="text-muted-foreground mt-2">Add or remove time slots patients can book.</p>

      <div className="grid lg:grid-cols-2 gap-6 mt-8">
        <div className="card-soft p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Slots</h2>
            <div className="flex items-center gap-3 text-sm">
              <button onClick={goPrev} disabled={isSameDay(day, today)} className="disabled:opacity-30">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-medium">{format(day, "MMM d, yyyy")}</span>
              <button onClick={() => setDay(addDays(day, 1))}><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="space-y-2 mt-4">
            {slots.length === 0 && <p className="text-sm text-muted-foreground">No slots yet for this day.</p>}
            {slots.map((s, i) => (
              <div
                key={s.id}
                style={{ animationDelay: `${i * 60}ms` }}
                className="flex items-center justify-between border border-border rounded-lg px-4 py-3 opacity-0 animate-fade-up transition-all hover:border-primary/40 hover:shadow-sm"
              >
                <div>
                  <p className="font-medium">{format(parseISO(s.starts_at), "hh:mm a")} – {format(parseISO(s.ends_at), "hh:mm a")}</p>
                  <p className={`text-xs ${s.is_available ? "text-primary" : "text-muted-foreground"}`}>
                    {s.is_available ? "Available" : "Booked"}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => remove(s.id)} disabled={!s.is_available}
                  title={s.is_available ? "Delete" : "Cannot delete a booked slot"}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="card-soft p-6">
          <h2 className="text-lg font-bold">Add Slot</h2>
          <p className="text-sm text-muted-foreground">Slots will be added on {format(day, "EEEE, MMM d")}.</p>
          {isPastDay && (
            <p className="text-sm text-destructive mt-2">You can't add slots on a past date.</p>
          )}
          <div className="mt-5 space-y-4">
            <div>
              <Label>Start time</Label>
              <div className="flex gap-2 mt-1.5">
                <Select value={hour} onValueChange={setHour}>
                  <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {HOURS.map((h) => <SelectItem key={h} value={h}>{h}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={minute} onValueChange={setMinute}>
                  <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MINUTES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={meridiem} onValueChange={(v) => setMeridiem(v as "AM" | "PM")}>
                  <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AM">AM</SelectItem>
                    <SelectItem value="PM">PM</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Duration</Label>
              <Select value={String(duration)} onValueChange={(v) => setDuration(parseInt(v))}>
                <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => <SelectItem key={d} value={String(d)}>{d} minutes</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button className="mt-5 gap-2" onClick={addSlot} disabled={isPastDay}>
            <Plus className="h-4 w-4" /> Add Slot
          </Button>
        </div>
      </div>
      </div>
    </AppShell>
  );
};

export default Schedule;
