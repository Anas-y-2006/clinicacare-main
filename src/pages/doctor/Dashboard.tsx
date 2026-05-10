import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, doctorNav } from "@/components/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Check, X, ChevronLeft, ChevronRight, Ban, Phone, Trash2 } from "lucide-react";
import { format, parseISO, isToday, isAfter, addDays } from "date-fns";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface Appt {
  id: string;
  status: string;
  appointment_type: string;
  patient_id: string;
  slot_id: string;
  patient_name: string | null;
  patient_phone: string | null;
  concern: string | null;
  slot: { starts_at: string; ends_at: string } | null;
  patient: { full_name: string } | null;
}

/* ─── Helpers ─── */

const now = () => new Date();

/** True when the appointment slot is in the future. */
const isFutureAppt = (a: Appt) => a.slot && isAfter(parseISO(a.slot.ends_at), now());

/**
 * Safe-to-clear rule:
 *   status is cancelled/rejected  OR  slot time is in the past
 */
const isClearable = (a: Appt) =>
  ["cancelled", "rejected"].includes(a.status) ||
  (a.slot && !isAfter(parseISO(a.slot.ends_at), now()));

/* ─── UI Atoms ─── */

const StatusPill = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    accepted: "bg-success-soft text-success",
    pending: "bg-warning-soft text-warning-foreground",
    rejected: "bg-destructive-soft text-destructive",
    cancelled: "bg-secondary text-muted-foreground",
    completed: "bg-secondary text-muted-foreground",
  };
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1 ${map[status] ?? ""}`}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" /> {status[0].toUpperCase() + status.slice(1)}
  </span>;
};

/**
 * Render action buttons for a doctor appointment row.
 *
 * State machine:
 *   PAST appointment        → Hide ALL buttons
 *   PENDING  + future       → Accept + Reject
 *   ACCEPTED + future       → Cancel ONLY
 *   Everything else         → nothing
 */
const ActionButtons = ({
  a,
  onUpdate,
}: {
  a: Appt;
  onUpdate: (id: string, status: "accepted" | "rejected" | "cancelled", note?: string) => void;
}) => {
  const future = isFutureAppt(a);
  if (!future) return null; // past → no buttons

  if (a.status === "pending") {
    return (
      <div className="inline-flex gap-2 flex-wrap justify-end">
        <Button size="sm" className="gap-1" onClick={() => onUpdate(a.id, "accepted")}>
          <Check className="h-3.5 w-3.5" /> Accept
        </Button>
        <Button size="sm" variant="outline" className="gap-1"
          onClick={() => onUpdate(a.id, "rejected", "Provider unavailable at requested time.")}>
          <X className="h-3.5 w-3.5" /> Reject
        </Button>
      </div>
    );
  }

  if (a.status === "accepted") {
    return (
      <Button size="sm" variant="outline" className="gap-1 text-destructive border-destructive/30 hover:bg-destructive-soft hover:text-destructive"
        onClick={() => onUpdate(a.id, "cancelled", "Cancelled by doctor.")}>
        <Ban className="h-3.5 w-3.5" /> Cancel
      </Button>
    );
  }

  return null;
};

/* ─── Dashboard ─── */

const DoctorDashboard = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const [profile, setProfile] = useState<{ full_name: string; specialty: string | null } | null>(null);
  const [appts, setAppts] = useState<Appt[]>([]);
  const [day, setDay] = useState(new Date());
  const [slots, setSlots] = useState<{ id: string; starts_at: string; is_available: boolean }[]>([]);
  const [clearing, setClearing] = useState(false);

  const load = async () => {
    if (!user) return;
    const { data: p } = await supabase.from("profiles").select("full_name, specialty").eq("id", user.id).maybeSingle();
    setProfile(p as any);
    const { data } = await supabase.from("appointments")
      .select("id, status, appointment_type, patient_id, slot_id, patient_name, patient_phone, concern, slot:availability_slots(starts_at, ends_at), patient:profiles!appointments_patient_id_fkey(full_name)")
      .eq("doctor_id", user.id)
      .eq("hidden_by_doctor", false)
      .order("created_at", { ascending: false });
    setAppts((data ?? []) as any);
    const dayStart = new Date(day); dayStart.setHours(0,0,0,0);
    const dayEnd = new Date(day); dayEnd.setHours(23,59,59,999);
    const { data: s } = await supabase.from("availability_slots")
      .select("id, starts_at, is_available")
      .eq("doctor_id", user.id)
      .gte("starts_at", dayStart.toISOString())
      .lte("starts_at", dayEnd.toISOString())
      .order("starts_at");
    setSlots((s ?? []) as any);
  };

  useEffect(() => { document.title = "Appointments — ClinicaCare"; load(); }, [user, day]);

  /* Only show future pending requests in the sidebar panel */
  const pending = appts.filter((a) => a.status === "pending" && isFutureAppt(a));
  const today = appts.filter((a) => a.slot && isToday(parseISO(a.slot.starts_at)) && !["rejected","cancelled"].includes(a.status));

  /* History: everything that is not in pending or today's active list */
  const historyAppts = appts.filter(
    (a) =>
      ["cancelled", "rejected", "completed"].includes(a.status) ||
      (a.slot && !isAfter(parseISO(a.slot.ends_at), now()))
  );

  const updateStatus = async (id: string, status: "accepted" | "rejected" | "cancelled", note?: string) => {
    const { error } = await supabase.from("appointments").update({ status, notes: note ?? null }).eq("id", id);
    if (error) return toast.error(error.message);
    const labels: Record<string, string> = { accepted: "Booking accepted", rejected: "Booking rejected", cancelled: "Booking cancelled" };
    toast.success(labels[status]);
    load();
  };

  /**
   * Clear History (soft delete) — sets hidden_by_doctor=true for:
   *   - cancelled / rejected appointments
   *   - appointments whose slot is in the past
   * NEVER deletes future pending/accepted appointments.
   * The patient's copy remains untouched.
   */
  const clearHistory = async () => {
    setClearing(true);
    const toClear = historyAppts.filter(isClearable).map((a) => a.id);
    if (toClear.length === 0) {
      toast.info("Nothing to clear.");
      setClearing(false);
      return;
    }
    const { error } = await supabase
      .from("appointments")
      .update({ hidden_by_doctor: true })
      .in("id", toClear);
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success(`Cleared ${toClear.length} past record(s).`);
    load();
  };

  return (
    <AppShell items={doctorNav} ctaLabel="Manage Schedule" ctaTo="/doctor/schedule"
      userName={profile?.full_name || user?.email || "Doctor"} userSub={profile?.specialty ?? "Doctor"}>
      <div className="animate-page-enter">
      <h1 className="text-4xl font-bold">Appointments</h1>
      <p className="text-muted-foreground mt-2">Manage your upcoming patient consultations and schedule requests.</p>

      <div className="grid lg:grid-cols-[400px_1fr] gap-6 mt-8">
        {/* ── Pending Requests sidebar ── */}
        <div className="card-soft p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Pending Requests</h2>
            {pending.length > 0 && (
              <span className="bg-destructive-soft text-destructive text-xs font-semibold px-2 py-0.5 rounded-full">{pending.length} New</span>
            )}
          </div>
          <div className="mt-4 space-y-3">
            {pending.length === 0 && <p className="text-sm text-muted-foreground">No pending requests.</p>}
            {pending.map((a, i) => (
              <div
                key={a.id}
                style={{ animationDelay: `${i * 70}ms` }}
                className="border border-border rounded-xl p-4 opacity-0 animate-fade-up transition-all hover:border-primary/40 hover:shadow-md"
              >
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-semibold">{a.patient_name || a.patient?.full_name || "Patient"}</p>
                    <p className="text-xs text-muted-foreground">{a.appointment_type}</p>
                    {a.patient_phone && (
                      <p className="text-xs text-muted-foreground inline-flex items-center gap-1 mt-1">
                        <Phone className="h-3 w-3" /> {a.patient_phone}
                      </p>
                    )}
                  </div>
                  <div className="text-right text-xs text-primary">
                    <p>{a.slot ? format(parseISO(a.slot.starts_at), "MMM d") : "—"}</p>
                    <p>{a.slot ? format(parseISO(a.slot.starts_at), "hh:mm a") : ""}</p>
                  </div>
                </div>
                {a.concern && (
                  <p className="mt-2 text-xs text-muted-foreground bg-secondary/60 rounded-md p-2">{a.concern}</p>
                )}
                {/* Pending + Future → Accept / Reject only */}
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <Button size="sm" className="gap-1" onClick={() => updateStatus(a.id, "accepted")}>
                    <Check className="h-3.5 w-3.5" /> Accept
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1"
                    onClick={() => updateStatus(a.id, "rejected", "Provider unavailable at requested time.")}>
                    <X className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Main content ── */}
        <div className="space-y-6">
          {/* Today's appointments */}
          <div className="card-soft p-5">
            <h2 className="text-lg font-bold">Today's Appointments</h2>
            <div className="mt-3 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="text-left py-2">Patient</th>
                    <th className="text-left py-2">Time</th>
                    <th className="text-left py-2">Type</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-right py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {today.length === 0 && (
                    <tr><td colSpan={5} className="py-4 text-center text-muted-foreground">Nothing scheduled today.</td></tr>
                  )}
                  {today.map((a) => (
                    <tr key={a.id} className="border-t border-border">
                      <td className="py-3 font-medium">{a.patient_name || a.patient?.full_name || "Patient"}</td>
                      <td className="py-3">{a.slot ? format(parseISO(a.slot.starts_at), "hh:mm a") : ""}</td>
                      <td className="py-3">{a.appointment_type}</td>
                      <td className="py-3"><StatusPill status={a.status} /></td>
                      <td className="py-3 text-right">
                        <ActionButtons a={a} onUpdate={updateStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* All appointments */}
          <div className="card-soft p-5">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-lg font-bold">All Appointments</h2>

              {historyAppts.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive-soft hover:text-destructive">
                      <Trash2 className="h-3.5 w-3.5" /> Clear History
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Clear appointment history?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will permanently remove past, cancelled, and rejected appointments.
                        Active or future appointments will <strong>never</strong> be affected.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel disabled={clearing}>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={clearHistory}
                        disabled={clearing}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {clearing ? "Clearing..." : "Yes, clear history"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="text-left py-2">Patient</th>
                    <th className="text-left py-2">Date</th>
                    <th className="text-left py-2">Time</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-right py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {appts.length === 0 && (
                    <tr><td colSpan={5} className="py-4 text-center text-muted-foreground">No appointments yet.</td></tr>
                  )}
                  {appts.map((a) => (
                    <tr key={a.id} className="border-t border-border">
                      <td className="py-3 font-medium">{a.patient_name || a.patient?.full_name || "Patient"}</td>
                      <td className="py-3">{a.slot ? format(parseISO(a.slot.starts_at), "MMM d, yyyy") : "—"}</td>
                      <td className="py-3">{a.slot ? format(parseISO(a.slot.starts_at), "hh:mm a") : ""}</td>
                      <td className="py-3"><StatusPill status={a.status} /></td>
                      <td className="py-3 text-right">
                        <ActionButtons a={a} onUpdate={updateStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Manage Availability */}
          <div className="card-soft p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Manage Availability</h2>
              <div className="flex items-center gap-3 text-sm">
                <button onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="h-4 w-4" /></button>
                <span className="font-medium">{format(day, "MMM d, yyyy")}</span>
                <button onClick={() => setDay(addDays(day, 1))}><ChevronRight className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
              {slots.length === 0 && (
                <p className="text-sm text-muted-foreground col-span-full">No slots for this day.</p>
              )}
              {slots.map((s) => (
                <div key={s.id}
                  className={`rounded-xl border px-3 py-3 text-center ${s.is_available ? "border-border" : "bg-secondary border-transparent"}`}>
                  <p className="font-semibold">{format(parseISO(s.starts_at), "hh:mm a")}</p>
                  <p className={`text-xs ${s.is_available ? "text-primary" : "text-muted-foreground"}`}>
                    {s.is_available ? "Available" : "Booked"}
                  </p>
                </div>
              ))}
            </div>
            <Button variant="outline" className="mt-4" onClick={() => nav("/doctor/schedule")}>+ Manage slots</Button>
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  );
};

export default DoctorDashboard;
