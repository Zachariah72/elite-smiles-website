import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import MembershipCard from "@/components/MembershipCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Download, Printer } from "lucide-react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import type { Tables } from "@/integrations/supabase/types";
import { isMembershipApproved } from "@/features/membership/approval";
import { loadMemberPhotoObjectUrl } from "@/features/membership/photo-storage";

const MembershipCardPage = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [member, setMember] = useState<Tables<"members"> | null>(null);
  const [loading, setLoading] = useState(true);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
      return;
    }
    if (user) {
      let active = true;
      let photoObjectUrl: string | null = null;
      const loadMember = async () => {
        const { data, error } = await supabase.from("members").select("*").eq("user_id", user.id).maybeSingle();
        if (!active) return;
        if (error || !data) {
          navigate("/register");
          setLoading(false);
          return;
        }
        if (isMembershipApproved(data.approval_status)) {
          try {
            photoObjectUrl = await loadMemberPhotoObjectUrl(data.photo_url, data.user_id);
          } catch {
            photoObjectUrl = null;
          }
          if (!active) {
            if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
            return;
          }
          setMember({ ...data, photo_url: photoObjectUrl });
        } else {
          setMember(data);
        }
        setLoading(false);
      };
      void loadMember();
      return () => {
        active = false;
        if (photoObjectUrl) URL.revokeObjectURL(photoObjectUrl);
      };
    }
  }, [user, authLoading, navigate]);

  const downloadPNG = async () => {
    const front = frontRef.current;
    const back = backRef.current;
    if (!front || !back) return;
    for (const [element, label] of [[front, "front"], [back, "back"]] as const) {
      const canvas = await html2canvas(element, { scale: 3, useCORS: true, backgroundColor: null });
      const link = document.createElement("a");
      link.download = `mabawa-card-${label}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    }
  };

  const downloadPDF = async () => {
    const front = frontRef.current;
    const back = backRef.current;
    if (!front || !back) return;
    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: [85.6, 54] });

    const frontCanvas = await html2canvas(front, { scale: 3, useCORS: true, backgroundColor: null });
    pdf.addImage(frontCanvas.toDataURL("image/png"), "PNG", 0, 0, 85.6, 54);

    pdf.addPage([85.6, 54], "landscape");
    const backCanvas = await html2canvas(back, { scale: 3, useCORS: true, backgroundColor: null });
    pdf.addImage(backCanvas.toDataURL("image/png"), "PNG", 0, 0, 85.6, 54);

    pdf.save(`mabawa-card-${member?.member_no}.pdf`);
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Loading...</div>
      </div>
    );
  }

  if (!member) return null;

  if (!isMembershipApproved(member.approval_status)) {
    const pending = member.approval_status === "pending";
    return (
      <div className="min-h-screen bg-background px-4 py-12">
        <div className="mx-auto w-full max-w-xl">
          <Button type="button" variant="link" onClick={() => navigate("/")} className="mb-6 h-auto px-0 text-muted-foreground"><ArrowLeft className="mr-2 h-4 w-4" />Back to Home</Button>
          <Card className="border-border bg-card">
            <CardHeader><CardTitle className="font-display text-2xl">{pending ? "Membership under review" : "Membership not approved"}</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <p className="leading-relaxed text-muted-foreground">{pending ? "Your registration has been received. A membership card will be available after Mabawa approves your details." : "This registration has not been approved. Please contact Mabawa if you need help."}</p>
              <p className="text-sm text-muted-foreground">Member number: <span className="font-mono font-semibold text-foreground">{member.member_no}</span></p>
              <Button asChild variant="outline"><Link to="/account">Manage account</Link></Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-3xl mx-auto">
        <Button type="button" variant="link" onClick={() => navigate("/")} className="mb-6 h-auto px-0 text-muted-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" />Back to Home
        </Button>

        <h1 className="font-display text-3xl text-foreground mb-2">Your Membership Card</h1>
        <p className="text-muted-foreground mb-8">Member No: <span className="text-primary font-semibold">{member.member_no}</span></p>

        {/* Card Preview */}
        <div className="space-y-8">
          <div>
            <h2 className="text-sm text-muted-foreground mb-3 uppercase tracking-wider">Front</h2>
            <div ref={frontRef} className="inline-block shadow-2xl rounded-2xl">
              <MembershipCard member={member} side="front" />
            </div>
          </div>

          <div>
            <h2 className="text-sm text-muted-foreground mb-3 uppercase tracking-wider">Back</h2>
            <div ref={backRef} className="inline-block shadow-2xl rounded-2xl">
              <MembershipCard member={member} side="back" />
            </div>
          </div>
        </div>

        {/* Download Buttons */}
        <div className="flex flex-wrap gap-4 mt-8">
          <Button onClick={downloadPNG} className="bg-primary text-primary-foreground hover:bg-primary/90">
            <Download className="h-4 w-4 mr-2" /> Download PNG
          </Button>
          <Button onClick={downloadPDF} className="bg-accent text-accent-foreground hover:bg-accent/90">
            <Printer className="h-4 w-4 mr-2" /> Download PDF
          </Button>
        </div>
      </div>
    </div>
  );
};

export default MembershipCardPage;
