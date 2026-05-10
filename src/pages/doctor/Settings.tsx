import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell, doctorNav } from "@/components/AppShell";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { useNavigate } from "react-router-dom";

const DoctorSettings = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    document.title = "My Profile — ClinicaCare";
    if (!user) return;
    (async () => {
      const { data } = await supabase.from("profiles")
        .select("full_name, specialty, bio, avatar_url")
        .eq("id", user.id).maybeSingle();
      if (data) {
        setFullName(data.full_name ?? "");
        setSpecialty(data.specialty ?? "");
        setBio(data.bio ?? "");
        setAvatarUrl(data.avatar_url ?? null);
      }
    })();
  }, [user]);

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (upErr) { toast.error(upErr.message); setUploading(false); return; }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = pub.publicUrl;
    const { error: updErr } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
    if (updErr) { toast.error(updErr.message); setUploading(false); return; }
    setAvatarUrl(url);
    toast.success("Avatar updated");
    setUploading(false);
  };

  const onSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles")
      .update({ full_name: fullName, specialty, bio })
      .eq("id", user.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Profile saved");
    navigate("/doctor/dashboard");
  };

  return (
    <AppShell items={doctorNav} ctaLabel="Manage Schedule" ctaTo="/doctor/schedule"
      userName={fullName || user?.email || "Doctor"} userSub={specialty || "Doctor"}>
      <h1 className="text-4xl font-bold">My Profile</h1>
      <p className="text-muted-foreground mt-2">Manage how patients see you on ClinicaCare.</p>

      <div className="card-soft p-6 mt-8 max-w-2xl space-y-6">
        <div className="flex items-center gap-5">
          <Avatar className="h-24 w-24 aspect-square">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={fullName} className="object-cover" />}
            <AvatarFallback>{(fullName || "D").slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <Label htmlFor="avatar" className="cursor-pointer inline-flex items-center gap-2 px-3 py-2 rounded-md border border-border hover:bg-secondary text-sm">
              <Upload className="h-4 w-4" /> {uploading ? "Uploading…" : "Upload avatar"}
            </Label>
            <input id="avatar" type="file" accept="image/*" className="hidden" onChange={onUpload} disabled={uploading} />
            <p className="text-xs text-muted-foreground mt-1">PNG or JPG, up to a few MB.</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="specialty">Specialty</Label>
          <Input id="specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g. Cardiologist" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={5}
            placeholder="Tell patients about your background, experience, and approach." />
        </div>

        <Button onClick={onSave} disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
      </div>
    </AppShell>
  );
};

export default DoctorSettings;
