import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import logo from "@/assets/logo.png";
import { ArrowLeft, Mail } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function MicrosoftMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
      <rect x="1" y="1" width="7.5" height="7.5" fill="#F25022" />
      <rect x="9.5" y="1" width="7.5" height="7.5" fill="#7FBA00" />
      <rect x="1" y="9.5" width="7.5" height="7.5" fill="#00A4EF" />
      <rect x="9.5" y="9.5" width="7.5" height="7.5" fill="#FFB900" />
    </svg>
  );
}

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const { user, signUp, signIn, signInWithProvider, requestPasswordReset } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user) navigate("/membership-card", { replace: true });
  }, [navigate, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback("");
    if (!isLogin && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{12,}$/.test(password)) {
      toast({ title: "Choose a stronger password", description: "Use at least 12 characters with uppercase and lowercase letters and a number.", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = isLogin
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password, displayName);

      if (error) {
        toast({
          title: isLogin ? "Sign-in not completed" : "Account not created",
          description: isLogin ? "Check your email and password, then try again." : "Try again or sign in if you already have an account.",
          variant: "destructive",
        });
      } else if (!isLogin) {
        setFeedback("Check your email for a confirmation link. Your account will be ready after you confirm it.");
      } else {
        navigate("/membership-card");
      }
    } catch {
      toast({ title: "Sign-in not completed", description: "Please try again in a moment.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleProvider = async (provider: "google" | "microsoft" | "lovable") => {
    setLoading(true);
    try {
      const result = await signInWithProvider(provider);
      if (result.error) {
        toast({ title: "Sign-in not completed", description: "Please try again or choose another sign-in method.", variant: "destructive" });
      } else if (!result.redirected) {
        navigate("/membership-card");
      }
    } catch {
      toast({ title: "Sign-in not completed", description: "Please try again or choose another sign-in method.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      toast({ title: "Enter your email", description: "Add the email address you use for your Mabawa account." });
      return;
    }
    setLoading(true);
    try {
      const { error } = await requestPasswordReset(email.trim());
      if (error) {
        toast({ title: "Request not completed", description: "If this email matches an account, recovery instructions will be sent. Please try again later.", variant: "destructive" });
      } else {
        setFeedback("If an account matches this email, recovery instructions will be sent.");
      }
    } catch {
      toast({ title: "Request not completed", description: "If this email matches an account, recovery instructions will be sent. Please try again later.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Button asChild variant="link" className="mb-6 h-auto px-0 text-muted-foreground">
          <Link to="/"><ArrowLeft className="mr-2 h-4 w-4" />Back to Home</Link>
        </Button>

        <Card className="border-border bg-card">
          <CardHeader className="text-center">
            <img src={logo} alt="Mabawa Uplift Foundation" className="h-16 w-16 mx-auto mb-2 object-contain" />
            <CardTitle className="font-display text-2xl text-foreground">
              {isLogin ? "Welcome Back" : "Join Mabawa Uplift"}
            </CardTitle>
            <CardDescription className="text-muted-foreground">
              {isLogin ? "Sign in to access your membership" : "Create an account to become a member"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button type="button" variant="outline" className="w-full justify-center gap-3" disabled={loading} onClick={() => handleProvider("google")}>
                <GoogleMark />Continue with Google
              </Button>
              <Button type="button" variant="outline" className="w-full justify-center gap-3" disabled={loading} onClick={() => handleProvider("microsoft")}>
                <MicrosoftMark />Continue with Microsoft
              </Button>
              <Button type="button" variant="outline" className="w-full justify-center gap-3" disabled={loading} onClick={() => handleProvider("lovable")}>
                <LovableMark className="h-[18px] w-[18px]" />Continue with Lovable
              </Button>
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Facebook sign-in is not supported by the available account options.</p>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
              <span className="h-px flex-1 bg-border" /><span>OR CONTINUE WITH EMAIL</span><span className="h-px flex-1 bg-border" />
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isLogin && <div className="space-y-2">
                <Label htmlFor="display-name" className="text-foreground">Display name</Label>
                <Input id="display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} minLength={2} maxLength={100} autoComplete="name" required className="bg-muted border-border text-foreground" />
              </div>}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="bg-muted border-border text-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? "Your password" : "At least 12 characters"}
                  required
                  minLength={isLogin ? 1 : 12}
                  className="bg-muted border-border text-foreground"
                />
                {!isLogin && <p className="text-xs text-muted-foreground">Use at least 12 characters, including uppercase and lowercase letters and a number.</p>}
              </div>
              {isLogin && <Button type="button" variant="link" className="h-auto px-0 text-sm" disabled={loading} onClick={handlePasswordReset}><Mail className="mr-2 h-4 w-4" />Forgot password?</Button>}
              {feedback && <p role="status" className="text-sm text-muted-foreground">{feedback}</p>}
              <Button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                {loading ? "Loading..." : isLogin ? "Sign In" : "Create Account"}
              </Button>
            </form>
            <p className="text-center mt-4 text-sm text-muted-foreground">
              {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
              <Button type="button" variant="link" className="h-auto p-0 text-primary" onClick={() => { setIsLogin(!isLogin); setFeedback(""); }}>
                {isLogin ? "Sign Up" : "Sign In"}
              </Button>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Auth;
