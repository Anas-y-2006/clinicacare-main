import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, patientNav } from "@/components/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { Calendar, Clock, History, CheckCircle2, Hourglass, Stethoscope, Trash2 } from "lucide-react";
import { format, parseISO, isAfter } from "date-fns";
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
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

interface Appt {
  id: string;
  status: string;
  appointment_type: string;
  doctor_id: string;
  notes: string | null;
  created_at: string;
  slot: { starts_at: string; ends_at: string } | null;
  doctor: { full_name: string; specialty: string | null } | null;
}

/* ─── Helpers ─── */

const now = () => new Date();

/** True if the appointment's slot time is in the future. */
const isFuture = (a: Appt) => a.slot && isAfter(parseISO(a.slot.ends_at), now());

/**
 * Appointment is safe to clear:
 * - status is cancelled/rejected  OR
 * - the slot time is in the past
 */
const isClearable = (a: Appt) =>
  ["cancelled", "rejected"].includes(a.status) ||
  (a.slot && !isAfter(parseISO(a.slot.ends_at), now()));

/* ─── Components ─── */

const StatusPill = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    accepted: "bg-success-soft text-success border-success/30",
    pending: "bg-warning-soft text-warning-foreground border-warning/30",
    rejected: "bg-destructive-soft text-destructive border-destructive/30",
    cancelled: "bg-muted text-muted-foreground border-border",
    completed: "bg-primary-soft text-primary border-primary/30",
  };
  const label: Record<string, string> = {
    accepted: "Accepted",
    pending: "Pending",
    rejected: "Rejected",
    cancelled: "Cancelled",
    completed: "Completed",
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 ${map[status] ?? ""}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label[status] ?? status}
    </span>
  );
};

/**
 * Action button state machine for patient cards:
 *
 * PAST appointment       → no buttons at all
 * PENDING  + future      → Cancel button
 * ACCEPTED + future      → Cancel button
 * Everything else        → nothing
 */
const ApptCard = ({ a, onCancel, index = 0 }: { a: Appt; onCancel?: (id: string) => void; index?: number }) => {
  const future = isFuture(a);
  const showCancel =
    future &&
    onCancel &&
    (a.status === "pending" || a.status === "accepted");

  return (
    <article
      className="card-soft p-5 opacity-0 animate-fade-up transition-all hover:-translate-y-1 hover:shadow-md"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <div className="flex items-center justify-between">
        <StatusPill status={a.status} />
        <span className="text-xs text-muted-foreground">{a.appointment_type}</span>
      </div>
      <h3 className="text-lg font-bold mt-3 inline-flex items-center gap-2">
        <Stethoscope className="h-4 w-4 text-primary" />
        {a.doctor?.full_name ?? "Doctor"}
      </h3>
      {a.doctor?.specialty && <p className="text-xs text-muted-foreground">{a.doctor.specialty}</p>}
      <div className="mt-4 space-y-1.5 text-sm">
        <p className="inline-flex items-center gap-2"><Calendar className="h-4 w-4 text-muted-foreground" />
          {a.slot ? format(parseISO(a.slot.starts_at), "EEE, MMM dd, yyyy") : "—"}
        </p>
        <p className="inline-flex items-center gap-2"><Clock className="h-4 w-4 text-muted-foreground" />
          {a.slot ? `${format(parseISO(a.slot.starts_at), "hh:mm a")} – ${format(parseISO(a.slot.ends_at), "hh:mm a")}` : "—"}
        </p>
      </div>
      {a.status === "rejected" && a.notes && (
        <p className="mt-3 text-xs text-destructive bg-destructive-soft rounded-md p-2">{a.notes}</p>
      )}
      {showCancel && (
        <Button variant="outline" className="w-full mt-4 text-destructive border-destructive/30 hover:bg-destructive-soft hover:text-destructive"
          onClick={() => onCancel(a.id)}>Cancel Request</Button>
      )}
    </article>
  );
};

/* ─── Dashboard ─── */

const PatientDashboard = () => {
  const { user } = useAuth();
  const [appts, setAppts] = useState<Appt[]>([]);
  const [profileName, setProfileName] = useState("");
  const [clearing, setClearing] = useState(false);
  const nav = useNavigate();

  const load = async () => {
    if (!user) return;
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    setProfileName(p?.full_name ?? "");
    const { data } = await supabase
      .from("appointments")
      .select("id, status, appointment_type, doctor_id, notes, created_at, slot:availability_slots(starts_at, ends_at), doctor:profiles!appointments_doctor_id_fkey(full_name, specialty)")
      .eq("patient_id", user.id)
      .eq("hidden_by_patient", false)
      .order("created_at", { ascending: false });
    setAppts((data ?? []) as any);
  };

  useEffect(() => {
    document.title = "My Dashboard — ClinicaCare";
    load();
  }, [user]);

  const currentNow = now();
  const pending = appts.filter((a) => a.status === "pending");
  const confirmed = appts.filter(
    (a) => a.status === "accepted" && a.slot && isAfter(parseISO(a.slot.ends_at), currentNow),
  );
  const history = appts.filter((a) => !pending.includes(a) && !confirmed.includes(a));

  const cancel = async (id: string) => {
    const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Request cancelled");
    load();
  };

  /**
   * Clear History (soft delete) — sets hidden_by_patient=true for:
   *   - status cancelled/rejected   OR
   *   - slot time is in the past
   * NEVER touches future pending/accepted appointments.
   * The doctor's copy remains untouched.
   */
  const clearHistory = async () => {
    setClearing(true);
    const toClear = history.filter(isClearable).map((a) => a.id);
    if (toClear.length === 0) {
      toast.info("Nothing to clear.");
      setClearing(false);
      return;
    }
    const { error } = await supabase
      .from("appointments")
      .update({ hidden_by_patient: true })
      .in("id", toClear);
    setClearing(false);
    if (error) return toast.error(error.message);
    toast.success(`Cleared ${toClear.length} past record(s).`);
    load();
  };

  return (
    <AppShell items={patientNav} ctaLabel="New Appointment" ctaTo="/doctors"
      userName={profileName || user?.email || "Patient"} userSub="Patient">
      <div className="animate-page-enter">
      <h1 className="text-4xl font-bold">My Dashboard</h1>
      <p className="text-muted-foreground mt-2">
        Welcome back{profileName ? `, ${profileName.split(" ")[0]}` : ""}. Track your appointment requests and confirmed visits below.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-bold inline-flex items-center gap-2">
          <Hourglass className="h-5 w-5 text-warning-foreground" /> Pending Requests
          {pending.length > 0 && (
            <span className="text-xs font-semibold bg-warning-soft text-warning-foreground rounded-full px-2 py-0.5">
              {pending.length}
            </span>
          )}
        </h2>
        <div className="mt-4 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pending.length === 0 && (
            <div className="card-soft p-6 text-sm text-muted-foreground col-span-full">
              No pending requests.{" "}
              <button onClick={() => nav("/doctors")} className="text-primary font-medium">Book one now →</button>
            </div>
          )}
          {pending.map((a, i) => <ApptCard key={a.id} a={a} onCancel={cancel} index={i} />)}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold inline-flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-success" /> Confirmed Appointments
          {confirmed.length > 0 && (
            <span className="text-xs font-semibold bg-success-soft text-success rounded-full px-2 py-0.5">
              {confirmed.length}
            </span>
          )}
        </h2>
        <div className="mt-4 grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {confirmed.length === 0 && (
            <div className="card-soft p-6 text-sm text-muted-foreground col-span-full">
              No confirmed appointments yet.
            </div>
          )}
          {confirmed.map((a, i) => <ApptCard key={a.id} a={a} onCancel={cancel} index={i} />)}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h2 className="text-xl font-bold inline-flex items-center gap-2">
            <History className="h-5 w-5 text-primary" /> History
          </h2>

          {history.length > 0 && (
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
                    This will permanently remove past, cancelled, and rejected appointments from your history.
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

        <div className="card-soft mt-4 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="text-left px-5 py-3">Date</th>
                <th className="text-left px-5 py-3">Doctor</th>
                <th className="text-left px-5 py-3">Type</th>
                <th className="text-left px-5 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-6 text-muted-foreground text-center">No past appointments.</td></tr>
              )}
              {history.map((a) => (
                <tr key={a.id} className="border-t border-border">
                  <td className="px-5 py-4">{a.slot ? format(parseISO(a.slot.starts_at), "MMM dd, yyyy hh:mm a") : "—"}</td>
                  <td className="px-5 py-4">{a.doctor?.full_name ?? "Doctor"}</td>
                  <td className="px-5 py-4">{a.appointment_type}</td>
                  <td className="px-5 py-4"><StatusPill status={a.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      </div>
    </AppShell>
  );
};

export default PatientDashboard;
