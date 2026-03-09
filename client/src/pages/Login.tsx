import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowRight, Trophy, Shield, Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const [nickname, setNickname] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const submit = async () => {
    if (isSubmitting) return;

    const candidate = nickname.trim();
    if (!candidate) {
      toast({
        title: "Nickname required",
        description: "Enter a nickname to continue.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ nickname: candidate }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message || "Failed to login");
      }

      window.location.href = "/";
    } catch (error) {
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "Failed to login",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col md:flex-row relative overflow-hidden">
      {/* Abstract Background Elements */}
      <div className="absolute inset-0 z-0">
         <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px]" />
         <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600/10 blur-[120px]" />
      </div>

      {/* Left Panel - Hero */}
      <div className="flex-1 flex flex-col justify-center p-8 md:p-16 lg:p-24 relative z-10 border-r border-white/5">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 mb-8 backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest">System Online</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold text-white mb-6 leading-tight">
            Dive Deep. <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-orange-400">
              Win Big.
            </span>
          </h1>
          
          <p className="text-xl text-muted-foreground mb-12 max-w-lg leading-relaxed">
            The ultimate crash game experience. Predict the depth, secure the cargo, and surface before the pressure crushes you.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-4 rounded-xl bg-card/30 border border-white/5 backdrop-blur-sm">
              <Zap className="w-8 h-8 text-primary mb-3" />
              <h3 className="font-bold text-white mb-1">Instant Payouts</h3>
              <p className="text-sm text-muted-foreground">Automated crypto transfers</p>
            </div>
            <div className="p-4 rounded-xl bg-card/30 border border-white/5 backdrop-blur-sm">
              <Shield className="w-8 h-8 text-blue-400 mb-3" />
              <h3 className="font-bold text-white mb-1">Provably Fair</h3>
              <p className="text-sm text-muted-foreground">Verify every round hash</p>
            </div>
            <div className="p-4 rounded-xl bg-card/30 border border-white/5 backdrop-blur-sm">
              <Trophy className="w-8 h-8 text-orange-400 mb-3" />
              <h3 className="font-bold text-white mb-1">Live Battles</h3>
              <p className="text-sm text-muted-foreground">Compete against others</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Login */}
      <div className="w-full md:w-[480px] bg-card/50 backdrop-blur-xl flex flex-col justify-center p-8 md:p-12 relative z-20 shadow-2xl">
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-primary/20 rounded-2xl flex items-center justify-center mx-auto mb-6 text-primary">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-8 h-8">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Welcome Aboard</h2>
          <p className="text-muted-foreground">Enter a nickname to access the control deck</p>
        </div>

        <div className="space-y-4">
          <Input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Your nickname (e.g. DeepDiver)"
            className="h-12 bg-background/70 border-white/10"
            maxLength={24}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
          />

          <Button
            size="lg"
            className="w-full h-14 text-lg font-bold bg-white text-black hover:bg-white/90 shadow-lg shadow-white/10"
            onClick={submit}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Connecting..." : "Enter the Game"}
            <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
          
          <p className="text-xs text-center text-muted-foreground mt-8">
            By accessing DeepDive, you agree to our Terms of Service and Risk Disclosure. 
            Gambling involves risk. Please play responsibly.
          </p>
        </div>
      </div>
    </div>
  );
}
