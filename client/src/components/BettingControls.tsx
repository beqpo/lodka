import { useState, useEffect } from "react";
import { useGameActions, useUserBalance } from "@/hooks/use-game";
import { useAuth } from "@/hooks/use-auth";
import type { GameStateResponse, BetResponse } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Coins, Rocket, ShieldAlert, ArrowUpCircle } from "lucide-react";
import confetti from "canvas-confetti";

interface BettingControlsProps {
  gameState: GameStateResponse | null;
  activeBets: BetResponse[];
}

export function BettingControls({ gameState, activeBets }: BettingControlsProps) {
  const { user } = useAuth();
  const { data: balanceData } = useUserBalance();
  const { placeBet, cashout } = useGameActions();
  
  const [amount, setAmount] = useState<string>("10");
  const [autoCashoutEnabled, setAutoCashoutEnabled] = useState(false);
  const [autoCashoutValue, setAutoCashoutValue] = useState<string>("2.00");
  
  const myBet = activeBets.find(b => b.userId === user?.id && b.status === 'active');
  const isWaiting = gameState?.status === 'waiting';
  const isFlying = gameState?.status === 'flying';
  const isCrashed = gameState?.status === 'crashed';

  // Quick bet helpers
  const handleQuickBet = (val: number) => setAmount(val.toString());
  const handleHalf = () => setAmount((prev) => Math.max(1, Math.floor(Number(prev) / 2)).toString());
  const handleDouble = () => setAmount((prev) => (Number(prev) * 2).toString());

  const onBet = () => {
    const betAmount = Number(amount);
    if (isNaN(betAmount) || betAmount <= 0) {
      return;
    }
    placeBet.mutate({
      amount: betAmount,
      autoCashout: autoCashoutEnabled ? Number(autoCashoutValue) : undefined
    });
  };

  const onCashout = () => {
    if (!myBet || !gameState) return;
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#27ae60', '#f1c40f']
    });
    cashout.mutate({ gameId: gameState.id });
  };

  const getButtonState = () => {
    if (!user) return { text: "Login to Play", disabled: true, action: () => {}, variant: "secondary" as const };
    
    if (isWaiting) {
      if (myBet) return { text: "Bet Placed", disabled: true, action: () => {}, variant: "outline" as const };
      return { text: "PLACE BET", disabled: placeBet.isPending, action: onBet, variant: "default" as const };
    }
    
    if (isFlying) {
      if (myBet) {
        const currentProfit = myBet.amount * gameState!.multiplier;
        return { 
          text: `CASHOUT ${currentProfit.toFixed(2)}`, 
          disabled: cashout.isPending, 
          action: onCashout,
          variant: "warning" as const 
        };
      }
      return { text: "WAIT FOR NEXT ROUND", disabled: true, action: () => {}, variant: "secondary" as const };
    }

    return { text: "CRASHED", disabled: true, action: () => {}, variant: "destructive" as const };
  };

  const btnState = getButtonState();

  return (
    <Card className="p-6 bg-card/50 backdrop-blur-md border-white/10 space-y-6">
      <div className="space-y-4">
        <div className="flex justify-between items-center text-sm font-medium">
          <span className="flex items-center gap-2 text-muted-foreground"><Coins className="w-4 h-4 text-primary" /> Bet Amount</span>
          <span className="text-primary font-bold px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 shadow-[0_0_15px_rgba(241,196,15,0.2)]">
            Balance: {balanceData?.balance ?? 0}
          </span>
        </div>
        
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input 
              type="number" 
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="bg-background/50 border-white/10 text-lg font-mono pl-4 h-12"
              disabled={!!myBet || !isWaiting}
            />
          </div>
          <Button variant="outline" onClick={handleHalf} disabled={!isWaiting || !!myBet} className="h-12 w-12 font-mono">½</Button>
          <Button variant="outline" onClick={handleDouble} disabled={!isWaiting || !!myBet} className="h-12 w-12 font-mono">2x</Button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {[10, 50, 100, 500].map(val => (
            <Button 
              key={val} 
              variant="secondary" 
              size="sm" 
              onClick={() => handleQuickBet(val)}
              disabled={!isWaiting || !!myBet}
              className="hover:bg-primary/20 hover:text-primary transition-colors"
            >
              {val}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-white/5">
        <div className="flex items-center justify-between">
          <Label htmlFor="auto-cashout" className="cursor-pointer">Auto Cashout</Label>
          <div className="flex items-center gap-3">
            {autoCashoutEnabled && (
              <div className="relative w-24">
                <Input 
                  id="auto-val" 
                  type="number" 
                  step="0.1" 
                  min="1.01"
                  value={autoCashoutValue}
                  onChange={(e) => setAutoCashoutValue(e.target.value)}
                  className="h-8 text-right pr-8 bg-background/50 border-white/10"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">x</span>
              </div>
            )}
            <Switch 
              id="auto-cashout" 
              checked={autoCashoutEnabled}
              onCheckedChange={setAutoCashoutEnabled}
              disabled={!!myBet || !isWaiting}
            />
          </div>
        </div>
      </div>

      <Button 
        className={`w-full h-16 text-2xl font-bold tracking-widest shadow-lg transition-all duration-200 ${
          btnState.variant === 'warning' 
            ? 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/20' 
            : btnState.variant === 'destructive'
            ? 'bg-destructive/50 text-destructive-foreground cursor-not-allowed'
            : btnState.variant === 'default'
            ? 'bg-gradient-to-r from-primary to-yellow-400 text-black shadow-primary/20 hover:scale-[1.02]'
            : ''
        }`}
        variant={btnState.variant === 'warning' ? 'default' : btnState.variant} // map warning to default for TS, styled via className
        disabled={btnState.disabled}
        onClick={btnState.action}
      >
        {isFlying && myBet && !cashout.isPending && (
          <span className="mr-3 animate-pulse">●</span>
        )}
        {btnState.text}
      </Button>
    </Card>
  );
}
