import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Camera, Upload } from "lucide-react";
import logo from "@/assets/logo.png";

const Register = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    full_name: typeof user?.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user?.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user?.user_metadata?.name === "string"
          ? user.user_metadata.name
          : "",
    id_number: "",
    phone: "",
    email: user?.email || "",
    membership_type: "18+" as "18+" | "junior",
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: "File too large", description: "Photo must be under 5MB", variant: "destructive" });
        return;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast({ title: "Unsupported photo", description: "Choose a JPEG, PNG, or WebP image.", variant: "destructive" });
        return;
      }
      setPhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate("/auth");
      return;
    }
    setLoading(true);

    try {
      // Check if user already has a membership
      const { data: existing, error: existingError } = await supabase
        .from("members")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (existingError) throw existingError;

      if (existing) {
        toast({ title: "Already registered", description: "You already have a membership.", variant: "destructive" });
        navigate("/membership-card");
        setLoading(false);
        return;
      }

      // Upload photo
      let photoPath: string | null = null;
      if (photo) {
        const extension = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
        const path = `${user.id}/passport.${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("member-photos")
          .upload(path, photo, { upsert: true });
        if (uploadError) throw uploadError;
        photoPath = path;
      }

      // Insert member
      const { data: member, error: insertError } = await supabase.from("members").insert({
        user_id: user.id,
        full_name: form.full_name,
        member_no: "",
        id_number: form.id_number,
        phone: form.phone,
        email: form.email,
        membership_type: form.membership_type,
        photo_url: photoPath,
      }).select("member_no, approval_status").single();

      if (insertError || !member) throw insertError ?? new Error("Registration could not be saved");

      toast({ title: "Application submitted", description: `Your registration is awaiting administrator approval. Member number: ${member.member_no}` });
      navigate("/membership-card");
    } catch {
      toast({ title: "Registration not completed", description: "Please review your details and try again.", variant: "destructive" });
    }
    setLoading(false);
  };

  if (!user) {
    navigate("/auth");
    return null;
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </button>

        <Card className="border-border bg-card">
          <CardHeader className="text-center">
            <img src={logo} alt="Mabawa Uplift Foundation" className="h-16 w-16 mx-auto mb-2 object-contain" />
            <CardTitle className="font-display text-2xl text-foreground">Member Registration</CardTitle>
            <CardDescription className="text-muted-foreground">
              Submit your details for membership review by Mabawa Uplift Foundation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Photo Upload */}
              <div className="flex flex-col items-center gap-3">
                <div
                  className="w-32 h-32 rounded-xl border-2 border-dashed border-border bg-muted flex items-center justify-center overflow-hidden"
                >
                  {photoPreview ? (
                    <img src={photoPreview} alt="Member photo preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center text-muted-foreground">
                      <Camera className="h-8 w-8 mx-auto mb-1" />
                      <span className="text-xs">Passport Photo</span>
                    </div>
                  )}
                </div>
                <input id="member-photo" ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-1" /> Upload Photo
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="full-name" className="text-foreground">Full Name *</Label>
                  <Input
                    id="full-name"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="John Doe"
                    required
                    className="bg-muted border-border text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="id-number" className="text-foreground">ID Number *</Label>
                  <Input
                    id="id-number"
                    value={form.id_number}
                    onChange={(e) => setForm({ ...form, id_number: e.target.value })}
                    placeholder="12345678"
                    required
                    className="bg-muted border-border text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone-number" className="text-foreground">Phone Number *</Label>
                  <Input
                    id="phone-number"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0724301244"
                    required
                    className="bg-muted border-border text-foreground"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="member-email" className="text-foreground">Email *</Label>
                  <Input
                    id="member-email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    type="email"
                    readOnly
                    aria-readonly="true"
                    placeholder="you@example.com"
                    required
                    className="bg-muted border-border text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-foreground">Membership Type *</Label>
                <RadioGroup
                  value={form.membership_type}
                  onValueChange={(v) => setForm({ ...form, membership_type: v as "18+" | "junior" })}
                  className="flex gap-6"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="18+" id="adult" />
                    <Label htmlFor="adult" className="text-foreground cursor-pointer">18+ Member</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="junior" id="junior" />
                    <Label htmlFor="junior" className="text-foreground cursor-pointer">Junior Member</Label>
                  </div>
                </RadioGroup>
              </div>

              <Button type="submit" disabled={loading} className="w-full bg-accent text-accent-foreground hover:bg-accent/90 font-semibold text-base py-6">
                {loading ? "Submitting…" : "Submit for Review"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Register;
