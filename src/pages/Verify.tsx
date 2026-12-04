import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, ArrowLeft } from "lucide-react";
import logo from "@/assets/logo.png";
import type { Tables } from "@/integrations/supabase/types";

const Verify = () => {
  const { memberNo } = useParams();
  const navigate = useNavigate();
  const [member, setMember] = useState<{ member_no: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (memberNo) {
      supabase
        .rpc("verify_member", { _member_no: memberNo })
        .then(({ data }) => {
          if (data?.[0]) {
            setMember(data[0]);
          } else {
            setNotFound(true);
          }
          setLoading(false);
        });
    }
  }, [memberNo]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground">Verifying membership...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Button type="button" variant="link" onClick={() => navigate("/")} className="mb-6 h-auto px-0 text-muted-foreground">
          <ArrowLeft className="mr-2 h-4 w-4" />Back to Home
        </Button>

        <Card className="border-border bg-card text-center">
          <CardHeader>
            <img src={logo} alt="Mabawa Uplift Foundation" className="h-16 w-16 mx-auto mb-2 object-contain" />
            <CardTitle className="font-display text-xl text-foreground">Member Verification</CardTitle>
          </CardHeader>
          <CardContent>
            {notFound ? (
              <div className="space-y-4">
                <XCircle className="h-16 w-16 mx-auto text-destructive" />
                <p className="text-foreground font-semibold">Member Not Found</p>
                <p className="text-muted-foreground text-sm">
                  This number is not currently verified: <span className="font-mono">{memberNo}</span>
                </p>
              </div>
            ) : member ? (
              <div className="space-y-4">
                <CheckCircle className="h-16 w-16 mx-auto text-accent" />
                <p className="text-accent font-bold text-lg">Verified Member ✓</p>
                <p className="text-sm text-muted-foreground">Approved membership number</p>
                <p className="rounded-md bg-muted px-4 py-3 font-mono font-semibold text-foreground">{member.member_no}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Verify;
