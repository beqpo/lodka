import type { BetResponse } from "@shared/schema";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Trophy, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface SidebarProps {
  bets: BetResponse[];
}

export function Sidebar({ bets }: SidebarProps) {
  const { user: currentUser } = useAuth();
  
  // Sort: Won bets first (highest profit), then active bets by amount
  const sortedBets = [...bets].sort((a, b) => {
    if (a.status === 'won' && b.status !== 'won') return -1;
    if (b.status === 'won' && a.status !== 'won') return 1;
    if (a.status === 'won' && b.status === 'won') return (b.profit || 0) - (a.profit || 0);
    return b.amount - a.amount;
  });

  const totalBet = bets.reduce((acc, b) => acc + b.amount, 0);

  return (
    <div className="flex flex-col h-full bg-card/30 border-l border-white/5 backdrop-blur-md w-80">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider">
          <Users className="w-4 h-4" />
          <span>Live Bets ({bets.length})</span>
        </div>
        <div className="text-xs font-mono text-primary">
          Pool: {totalBet}
        </div>
      </div>

      <ScrollArea className="flex-1 p-4">
        <div className="space-y-2">
          {sortedBets.map((bet) => {
            const isMe = bet.userId === currentUser?.id;
            const isWon = bet.status === 'won';
            
            return (
              <div 
                key={bet.id} 
                className={`
                  flex items-center justify-between p-3 rounded-lg border transition-all duration-300
                  ${isMe ? 'bg-primary/10 border-primary/30' : 'bg-background/40 border-white/5'}
                  ${isWon ? 'border-green-500/50 bg-green-500/10' : ''}
                `}
              >
                <div className="flex items-center gap-3">
                  <Avatar className="w-8 h-8 border border-white/10">
                    <AvatarImage src={bet.avatar} />
                    <AvatarFallback className="text-xs bg-muted text-muted-foreground">
                      {bet.username?.substring(0, 2).toUpperCase() || "??"}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className={`text-sm font-medium ${isMe ? 'text-primary' : 'text-foreground'}`}>
                      {isMe ? "You" : bet.username || "Player"}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {bet.amount}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  {isWon ? (
                    <div className="flex flex-col items-end">
                      <Badge variant="outline" className="border-green-500 text-green-400 bg-green-500/10 mb-1">
                        {bet.multiplier}x
                      </Badge>
                      <span className="text-green-400 font-bold text-sm">+{bet.profit}</span>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      {bet.status === 'active' ? 'Playing' : 'Crashed'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          
          {bets.length === 0 && (
            <div className="text-center py-10 text-muted-foreground text-sm italic">
              No bets yet...
            </div>
          )}
        </div>
      </ScrollArea>
      
      {/* House stats or extra info could go here */}
    </div>
  );
}
