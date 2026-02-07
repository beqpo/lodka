import { useState, useEffect, useRef, useCallback } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import type { GameStateResponse, BetResponse } from "@shared/schema";
import { WS_EVENTS } from "@shared/schema";

// WebSocket hook for real-time updates
export function useGameSocket() {
  const [gameState, setGameState] = useState<GameStateResponse | null>(null);
  const [activeBets, setActiveBets] = useState<BetResponse[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Determine protocol (ws or wss)
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const connect = () => {
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = () => {
        setIsConnected(true);
        console.log("Connected to game server");
      };

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          
          switch (message.type) {
            case WS_EVENTS.GAME_STATE:
              setGameState(message.payload);
              // Invalidate queries when game crashes/resets to sync history/balance
              if (message.payload.status === 'crashed' || message.payload.status === 'waiting') {
                queryClient.invalidateQueries({ queryKey: [api.games.history.path] });
                queryClient.invalidateQueries({ queryKey: [api.user.balance.path] });
              }
              break;
              
            case WS_EVENTS.BET_PLACED:
              setActiveBets(prev => {
                // Deduplicate by ID and only keep bets for the current game
                const exists = prev.find(b => b.id === message.payload.id);
                if (exists) return prev;
                return [...prev, message.payload];
              });
              break;

            case WS_EVENTS.CASHOUT:
              setActiveBets(prev => 
                prev.map(b => b.id === message.payload.id ? { ...b, ...message.payload, status: 'won' } : b)
              );
              queryClient.invalidateQueries({ queryKey: [api.user.balance.path] });
              break;

            case WS_EVENTS.PLAYER_JOINED:
              // Optional: Handle player join toasts/notifications
              break;
          }
        } catch (err) {
          console.error("Failed to parse WS message", err);
        }
      };

      socket.onclose = () => {
        setIsConnected(false);
        // Simple reconnect logic
        setTimeout(connect, 3000);
      };

      socket.onerror = (err) => {
        console.error("WebSocket error:", err);
      };
    };

    connect();

    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [queryClient]);

  // Reset active bets when game state changes to waiting
  useEffect(() => {
    if (gameState?.status === 'waiting') {
      setActiveBets([]);
    }
  }, [gameState?.status]);

  return { gameState, activeBets, isConnected };
}

// Hooks for API interactions
export function useGameActions() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const placeBet = useMutation({
    mutationFn: async (data: { amount: number; autoCashout?: number }) => {
      const res = await fetch(api.games.bet.path, {
        method: api.games.bet.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        if (res.status === 401) throw new Error("Unauthorized");
        const error = await res.json();
        throw new Error(error.message || "Failed to place bet");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Bet Placed",
        description: "Good luck! Get ready to dive.",
        className: "border-primary text-primary",
      });
      queryClient.invalidateQueries({ queryKey: [api.user.balance.path] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const cashout = useMutation({
    mutationFn: async (data: { gameId: number }) => {
      const res = await fetch(api.games.cashout.path, {
        method: api.games.cashout.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to cashout");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "CASHED OUT!",
        description: `Won ${(data.profit! / 100).toFixed(2)} credits at ${data.multiplier}x!`,
        className: "bg-green-500/10 border-green-500 text-green-500",
      });
      queryClient.invalidateQueries({ queryKey: [api.user.balance.path] });
    },
    onError: (error: Error) => {
      toast({
        title: "Too Late!",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return { placeBet, cashout };
}

export function useGameHistory() {
  return useQuery({
    queryKey: [api.games.history.path],
    queryFn: async () => {
      const res = await fetch(api.games.history.path);
      if (!res.ok) throw new Error("Failed to fetch history");
      return api.games.history.responses[200].parse(await res.json());
    },
    refetchInterval: 5000,
  });
}

export function useUserBalance() {
  return useQuery({
    queryKey: [api.user.balance.path],
    queryFn: async () => {
      const res = await fetch(api.user.balance.path);
      if (!res.ok) return { balance: 0 };
      return api.user.balance.responses[200].parse(await res.json());
    },
    // Don't refetch too aggressively, let mutations/WS trigger updates
    refetchOnWindowFocus: true,
  });
}
