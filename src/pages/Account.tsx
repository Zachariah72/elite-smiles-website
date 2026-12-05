import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import PageHeader from "@/components/PageHeader";
import { Section } from "@/features/platform/Shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Profile = { user_id: string; display_name: string; avatar_url: string | null };

const initialName = (user: { user_metadata?: Record<string, unknown> } | null) => {
  const metadata = user?.user_metadata;
  if (!metadata) return "";
  const value = metadata.display_name ?? metadata.full_name ?? metadata.name;
  return typeof value === "string" ? value : "";
};

const Account = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth", { replace: true });
    if (!user) return;

    let active = true;
    const loadProfile = async () => {
      let data: Profile | null = null;
      let loadError: { message: string } | null = null;
      try {
        const result = await supabase
          .from("profiles")
          .select("user_id, display_name, avatar_url")
          .eq("user_id", user.id)
          .maybeSingle();
        data = result.data;
        loadError = result.error;
      } catch {
        loadError = { message: "Profile request failed" };
      }

      if (!active) return;
      if (loadError) {
        setError("Your profile could not be loaded. Please try again.");
        setLoading(false);
        return;
      }

      if (data) {
        setProfile(data);
        setDisplayName(data.display_name || initialName(user));
        setLoading(false);
        return;
      }

      const candidateAvatar = user.user_metadata?.avatar_url ?? user.user_metadata?.picture;
      const avatarUrl = typeof candidateAvatar === "string" && candidateAvatar.startsWith("https://")
        ? candidateAvatar
        : null;
      const { data: created, error: createError } = await supabase
        .from("profiles")
        .upsert({ user_id: user.id, display_name: initialName(user), avatar_url: avatarUrl }, { onConflict: "user_id" })
        .select("user_id, display_name, avatar_url")
        .single();

      if (!active) return;
      if (createError) {
        setError("Your profile could not be initialized. Please try again.");
      } else {
        setProfile(created);
        setDisplayName(created.display_name);
      }
      setLoading(false);
    };

    void loadProfile();
    return () => { active = false; };
  }, [authLoading, navigate, user]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || displayName.trim().length < 2) return;
    setSaving(true);
    setError("");
    const { data, error: saveError } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("user_id", user.id)
      .select("user_id, display_name, avatar_url")
      .single();
    if (saveError) {
      setError("Your profile could not be saved. Please try again.");
    } else {
      setProfile(data);
      setDisplayName(data.display_name);
      toast({ title: "Profile saved" });
    }
    setSaving(false);
  };

  if (authLoading || loading) {
    return <Layout><PageHeader eyebrow="My account" title="Your profile" /><Section title="Account details"><p className="text-muted-foreground">Loading your details…</p></Section></Layout>;
  }
  if (!user) return null;
  if (!profile) {
    return <Layout><PageHeader eyebrow="My account" title="Your profile" /><Section title="Account details"><p role="alert" className="text-sm text-destructive">{error || "Your profile is not available right now."}</p><Button type="button" className="mt-4" onClick={() => window.location.reload()}>Try again</Button></Section></Layout>;
  }

  return (
    <Layout>
      <PageHeader eyebrow="My account" title="Your profile" subtitle="Manage the name connected to your Mabawa account." />
      <Section title="Account details">
        <div className="max-w-2xl">
          {profile.avatar_url && <img src={profile.avatar_url} alt="Your account photo" referrerPolicy="no-referrer" className="mb-6 h-16 w-16 rounded-full object-cover" />}
          <form onSubmit={saveProfile} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="display-name">Display name</Label>
              <Input id="display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={100} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-email">Email</Label>
              <Input id="account-email" type="email" value={user.email ?? ""} readOnly aria-readonly="true" />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={saving || displayName.trim().length < 2}>{saving ? "Saving…" : "Save profile"}</Button>
          </form>
        </div>
      </Section>
      <Section title="Membership" tone>
        <p className="max-w-2xl leading-relaxed text-muted-foreground">Membership details are reviewed before a card becomes available.</p>
        <Button asChild className="mt-5"><Link to="/membership-card">View membership</Link></Button>
      </Section>
    </Layout>
  );
};

export default Account;