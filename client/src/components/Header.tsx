import { useAuth } from "@/hooks/use-auth";
import { useUserBalance } from "@/hooks/use-game";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Wallet, LogOut, User } from "lucide-react";
import { Link } from "wouter";

export function Header() {
  const { user, logout } = useAuth();
  const { data: balanceData } = useUserBalance();

  return (
    <header className="h-16 border-b border-white/5 bg-background/50 backdrop-blur-md flex items-center justify-between px-6 z-50 sticky top-0">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-orange-500 flex items-center justify-center shadow-lg shadow-primary/20">
          <span className="text-black font-bold text-xl font-display">D</span>
        </div>
        <h1 className="text-2xl font-display font-bold tracking-tight text-white hidden md:block">
          Deep<span className="text-primary">Dive</span>
        </h1>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <>
            <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full border border-primary/20 shadow-[0_0_15px_rgba(241,196,15,0.1)] transition-all hover:bg-primary/20">
              <Wallet className="w-4 h-4 text-primary" />
              <span className="font-mono font-bold text-primary drop-shadow-[0_0_8px_rgba(241,196,15,0.4)]">{balanceData?.balance?.toFixed(0) ?? "0"}</span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full ring-2 ring-white/10 hover:ring-primary/50 transition-all p-0">
                  <Avatar>
                    <AvatarImage src={user.profileImageUrl || undefined} />
                    <AvatarFallback className="bg-primary/20 text-primary font-bold">
                      {user.firstName?.[0] || user.email?.[0] || "U"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-card border-white/10 text-foreground">
                <div className="p-2 border-b border-white/5 mb-2">
                  <p className="text-sm font-bold">{user.firstName || "Player"}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
                <DropdownMenuItem disabled>
                  <User className="mr-2 h-4 w-4" /> Profile
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => logout()} className="text-red-400 focus:text-red-400">
                  <LogOut className="mr-2 h-4 w-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        ) : (
          <Button asChild className="font-bold tracking-wide">
            <a href="/api/login">LOGIN TO PLAY</a>
          </Button>
        )}
      </div>
    </header>
  );
}
