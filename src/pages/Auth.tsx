import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowRight, Mail, Lock, User as UserIcon, Stethoscope, Shield, Loader2 } from "lucide-react";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Min 8 characters").max(72),
});
const signUpSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, "Required").max(100),
});

type Mode = "login" | "signup";
type Role = "patient" | "doctor";

const DOCTOR_INVITE_CODE = "CLINIC2024";

const Auth = () => {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [role, setRole] = useState<Role>("patient");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const parsed = signUpSchema.safeParse({ email, password, fullName });
        if (!parsed.success) {
          toast.error(parsed.error.issues[0].message);
          return;
        }
        if (role === "doctor" && inviteCode.trim() !== DOCTOR_INVITE_CODE) {
          toast.error("Invalid doctor invite code");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/`,
            data: { full_name: fullName, role, specialty: role === "doctor" ? specialty : null },
          },
        });
        if (error) {
          if (/already|registered|exists/i.test(error.message)) {
            toast.error("This email is already registered. Please sign in instead.");
          } else {
            toast.error(error.message);
          }
          return;
        }
        // Detect "user already exists" silent case (identities array empty)
        if (data.user && Array.isArray((data.user as any).identities) && (data.user as any).identities.length === 0) {
          toast.error("This email is already registered. Please sign in instead.");
          return;
        }
        toast.success("Account created. You're signed in.");
        nav(role === "doctor" ? "/doctor/dashboard" : "/patient/dashboard");
      } else {
        const parsed = loginSchema.safeParse({ email, password });
        if (!parsed.success) {
          toast.error(parsed.error.issues[0].message);
          return;
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back!");
        nav("/");
      }
    } catch (err: any) {
      toast.error(err.message ?? "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const forgot = async () => {
    // Validate the email field before hitting the network
    const result = z.string().trim().email("Enter a valid email address").safeParse(email);
    if (!result.success) return toast.error(result.error.issues[0].message);
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Reset link sent! Check your inbox.");
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-soft/40 to-background">
      <div className="container py-6">
        <Logo />
      </div>

      <div className="container flex justify-center py-8">
        <div className="w-full max-w-md">
          <div className="card-soft p-8">
            <div className="text-center">
              <h1 className="text-3xl font-bold">{mode === "login" ? "Welcome Back" : "Create Account"}</h1>
              <p className="text-muted-foreground mt-1">Access your clinical portal</p>
            </div>

            <div className="mt-6 grid grid-cols-2 p-1 bg-secondary rounded-xl text-sm">
              <button onClick={() => setMode("login")}
                className={`py-2 rounded-lg font-medium ${mode === "login" ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>
                Login
              </button>
              <button onClick={() => setMode("signup")}
                className={`py-2 rounded-lg font-medium ${mode === "signup" ? "bg-card text-primary shadow-sm" : "text-muted-foreground"}`}>
                Sign Up
              </button>
            </div>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <Label className="mb-2 block">I am a:</Label>
                <div className="grid grid-cols-2 gap-3">
                  <RoleBtn active={role === "patient"} onClick={() => setRole("patient")} icon={<UserIcon className="h-4 w-4" />} label="Patient" />
                  <RoleBtn active={role === "doctor"} onClick={() => setRole("doctor")} icon={<Stethoscope className="h-4 w-4" />} label="Doctor" />
                </div>
              </div>

              {mode === "signup" && (
                <>
                  <Field label="Full Name" icon={<UserIcon className="h-4 w-4" />}
                    value={fullName} onChange={setFullName} placeholder="Sarah Jenkins" />
                  {role === "doctor" && (
                    <>
                      <Field label="Specialty" icon={<Shield className="h-4 w-4" />}
                        value={specialty} onChange={setSpecialty} placeholder="Cardiologist" />
                      <Field label="Doctor Invite Code" icon={<Shield className="h-4 w-4" />}
                        value={inviteCode} onChange={setInviteCode} placeholder="Enter invite code" />
                    </>
                  )}
                </>
              )}

              <Field label="Email Address" icon={<Mail className="h-4 w-4" />} type="email"
                value={email} onChange={setEmail} placeholder="name@example.com" />

              <div>
                <div className="flex justify-between mb-1.5">
                  <Label>Password</Label>
                  {mode === "login" && (
                    <button type="button" onClick={forgot} className="text-xs text-primary font-medium">Forgot password?</button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input type="password" className="pl-10" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
                </div>
              </div>

              <Button type="submit" className="w-full gap-2" size="lg" disabled={busy}>
                {busy
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <>{mode === "login" ? "Sign In" : "Create Account"} <ArrowRight className="h-4 w-4 rtl:rotate-180" /></>}
              </Button>
            </form>
          </div>
          <p className="text-center text-xs text-muted-foreground mt-6">
            © {new Date().getFullYear()} ClinicaCare Medical Group.
          </p>
        </div>
      </div>
    </div>
  );
};

const RoleBtn = ({ active, onClick, icon, label }: any) => (
  <button type="button" onClick={onClick}
    className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition ${
      active ? "border-primary bg-primary-soft text-primary" : "border-border bg-card hover:bg-secondary"
    }`}>
    {icon} {label}
  </button>
);

const Field = ({ label, icon, value, onChange, placeholder, type = "text" }: any) => (
  <div>
    <Label className="mb-1.5 block">{label}</Label>
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>
      <Input type={type} className="pl-10" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  </div>
);

export default Auth;
