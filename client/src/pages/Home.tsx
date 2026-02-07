import { useGameSocket } from "@/hooks/use-game";
import { GameCanvas } from "@/components/GameCanvas";
import { BettingControls } from "@/components/BettingControls";
import { Sidebar } from "@/components/Sidebar";
import { HistoryRibbon } from "@/components/HistoryRibbon";
import { Header } from "@/components/Header";
import { Loader2, WifiOff } from "lucide-react";

export default function Home() {
  const { gameState, activeBets, isConnected } = useGameSocket();

  if (!isConnected && !gameState) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background text-white gap-4">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
        <p className="text-muted-foreground font-mono animate-pulse">Establishing secure uplink...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground overflow-hidden">
      <Header />
      
      <main className="flex-1 flex overflow-hidden relative">
        {/* Main Game Area */}
        <div className="flex-1 flex flex-col relative z-10">
          <div className="flex-1 p-4 md:p-6 lg:p-8 flex flex-col gap-6 overflow-y-auto">
            
            {/* Connection Status Indicator */}
            {!isConnected && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-destructive/90 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-xl backdrop-blur-md">
                <WifiOff className="w-4 h-4" />
                <span className="text-xs font-bold uppercase">Connection Lost - Reconnecting</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full min-h-[600px]">
              {/* Game Viewport */}
              <div className="lg:col-span-8 flex flex-col gap-4">
                <div className="flex-1 relative min-h-[400px]">
                  <GameCanvas gameState={gameState} />
                </div>
                <HistoryRibbon />
              </div>

              {/* Controls */}
              <div className="lg:col-span-4 flex flex-col justify-end">
                 <BettingControls gameState={gameState} activeBets={activeBets} />
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar (Desktop) */}
        <div className="hidden xl:block h-full">
          <Sidebar bets={activeBets} />
        </div>
      </main>

      {/* Mobile Drawer for Sidebar could go here if needed, keeping it simple for now */}
    </div>
  );
}
