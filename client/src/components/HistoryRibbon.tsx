import { useGameHistory } from "@/hooks/use-game";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

export function HistoryRibbon() {
  const { data: history } = useGameHistory();

  if (!history) return null;

  return (
    <div className="w-full h-16 bg-card/50 backdrop-blur-md border-t border-white/5 flex items-center px-4 overflow-hidden relative">
      <div className="absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-background to-transparent z-10" />
      <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-background to-transparent z-10" />
      
      <div className="flex gap-2 items-center justify-end w-full overflow-x-auto no-scrollbar mask-image-linear-gradient">
        <AnimatePresence initial={false}>
          {history.map((game) => (
            <motion.div
              key={game.id}
              initial={{ opacity: 0, x: 20, scale: 0.8 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              className={cn(
                "flex-shrink-0 px-3 py-1.5 rounded-lg font-mono font-bold text-sm tracking-wide border min-w-[4rem] text-center shadow-lg backdrop-blur-sm",
                game.crashPoint && game.crashPoint >= 2.0
                  ? "bg-green-500/10 border-green-500/30 text-green-400"
                  : "bg-red-500/10 border-red-500/30 text-red-400"
              )}
            >
              {game.crashPoint?.toFixed(2)}x
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      
      <div className="ml-4 flex items-center gap-2 text-xs text-muted-foreground font-medium uppercase tracking-widest whitespace-nowrap">
        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
        Live History
      </div>
    </div>
  );
}
