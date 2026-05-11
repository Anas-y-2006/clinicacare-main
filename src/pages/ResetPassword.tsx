import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { Lock, Loader2, ShieldCheck } from "lucide-react";

const ResetPassword = () => {
  const [password, setPassword]       = useState("");
  const [confirm,  setConfirm]        = useState("");
  const [busy,     setBusy]           = useState(false);
  const [done,     setDone]           = useState(false); // prevents double-submit
  const nav = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (done) return;

    /* ── Client-side validation ── */
    if (password.length < 8)
      return toast.error("Password must be at least 8 characters.");
    if (password !== confirm)
      return toast.error("Passwords do not match.");

    setBusy(true);

    /* ── 1. Update the password (uses the magic-link session Supabase created) ── */
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setBusy(false);
      return toast.error(error.message);
    }

    /* ── 2. CRITICAL: Kill the temporary reset session immediately ──
     * This prevents the user from being silently logged in and navigated
     * to a protected page. They MUST log in again with their new password.
     */
    await supabase.auth.signOut();

    setDone(true);
    setBusy(false);

    toast.success("Password updated! Please log in with your new credentials.");
    nav("/auth", { replace: true }); // replace so Back button doesn't return to this page
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-primary-soft/40 to-background">
      {/* Top bar with logo */}
      <div className="container py-6">
        <Logo />
      </div>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="card-soft p-8 space-y-6">
            {/* Header */}
            <div className="text-center">
              <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-primary/10 grid place-items-center">
                <ShieldCheck className="h-7 w-7 text-primary" />
              </div>
              <h1 className="text-2xl font-bold">Set a new password</h1>
              <p className="text-muted-foreground text-sm mt-1">
                Choose a strong password you haven't used before.
              </p>
            </div>

            {/* Form */}
            <form onSubmit={submit} className="space-y-4">
              {/* New password */}
              <div>
                <Label className="mb-1.5 block">New Password</Label>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="password"
                    className="ps-10"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 characters"
                    required
                    minLength={8}
                    disabled={busy || done}
                  />
                </div>
              </div>

              {/* Confirm password */}
              <div>
                <Label className="mb-1.5 block">Confirm Password</Label>
                <div className="relative">
                  <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="password"
                    className="ps-10"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Repeat your new password"
                    required
                    minLength={8}
                    disabled={busy || done}
                  />
                </div>
                {/* Inline mismatch hint */}
                {confirm.length > 0 && password !== confirm && (
                  <p className="text-xs text-destructive mt-1">Passwords do not match.</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full gap-2"
                size="lg"
                disabled={busy || done}
              >
                {busy
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : "Update Password"}
              </Button>
            </form>

            {/* Back link */}
            <p className="text-center text-sm text-muted-foreground">
              Remember your password?{" "}
              <button
                type="button"
                onClick={() => nav("/auth")}
                className="text-primary font-medium hover:underline"
              >
                Sign in
              </button>
            </p>
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            © {new Date().getFullYear()} ClinicaCare Medical Group.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
