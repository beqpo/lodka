import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer } from 'ws';
import { storage } from "./storage";
import { api } from "@shared/routes";
import { WS_EVENTS } from "@shared/schema";
import { gameEngine } from "./game";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Auth FIRST
  await setupAuth(app);
  registerAuthRoutes(app);

  // Setup WebSocket
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  gameEngine.setWss(wss);
  
  wss.on('connection', (ws) => {
    ws.send(JSON.stringify({ type: WS_EVENTS.GAME_STATE, payload: gameEngine.getState() }));
  });

  // === API ROUTES ===
  
  // Game State
  app.get(api.games.current.path, (req, res) => {
    res.json(gameEngine.getState());
  });

  app.get(api.games.history.path, async (req, res) => {
    const history = await storage.getGameHistory();
    res.json(history);
  });

  // User Balance
  app.get(api.user.balance.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const user = req.user as any;
    const wallet = await storage.getWallet(user.claims.sub);
    res.json({ balance: wallet?.balance ?? 0 });
  });

  // Update Profile Image
  app.post("/api/user/profile-image", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    const { profileImageUrl } = req.body;
    if (!profileImageUrl) return res.status(400).json({ message: "Profile image URL required" });
    const user = req.user as any;
    const updatedUser = await storage.updateProfileImage(user.claims.sub, profileImageUrl);
    res.json(updatedUser);
  });

  // Place Bet
  app.post(api.games.bet.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    
    if (gameEngine.getStatus() !== 'waiting') {
      return res.status(400).json({ message: "Game is active, cannot bet" });
    }
    
    try {
      const input = api.games.bet.input.parse(req.body);
      const user = req.user as any;
      const userId = user.claims.sub;
      
      const wallet = await storage.getWallet(userId);
      // We are moving to 1:1 units as requested by user.
      // 30000 balance, place bet 5000 -> 25000 left.
      const amount = Math.floor(input.amount);
      
      if (!wallet || wallet.balance < amount) {
        return res.status(400).json({ message: `Insufficient funds. Your balance: ${wallet?.balance ?? 0}, Bet: ${amount}` });
      }

      // Deduct balance
      await storage.updateBalance(userId, -amount);
      
      const bet = await storage.placeBet({
        userId,
        gameId: gameEngine.getCurrentGameId()!,
        amount,
        autoCashout: input.autoCashout,
        status: 'active'
      } as any);

      // Broadcast bet to all clients
      const userFull = await storage.getUser(userId);
      gameEngine.emit(WS_EVENTS.BET_PLACED, { 
        ...bet,
        username: userFull?.firstName || "You",
        avatar: userFull?.profileImageUrl
      });
      
      res.status(201).json(bet);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal server error" });
      }
    }
  });

  // Cashout
  app.post(api.games.cashout.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Unauthorized" });
    
    if (gameEngine.getStatus() !== 'flying') {
      return res.status(400).json({ message: "Cannot cashout now" });
    }
    
    try {
      const input = api.games.cashout.input.parse(req.body);
      const user = req.user as any;
      
      const bet = await storage.getUserBetForGame(user.claims.sub, input.gameId);
      
      if (!bet || bet.status !== 'active') {
        return res.status(400).json({ message: "No active bet found" });
      }
      
      const currentMultiplier = Number(gameEngine.getMultiplier().toFixed(2));
      const profit = Math.floor(bet.amount * currentMultiplier); // Total return (1:1 units)
      
      // Update bet
      const updatedBet = await storage.cashOutBet(bet.id, currentMultiplier, profit);
      
      // Add balance
      await storage.updateBalance(user.claims.sub, profit);

      // Broadcast cashout
      const userFull = await storage.getUser(user.claims.sub);
      gameEngine.emit(WS_EVENTS.CASHOUT, {
        id: updatedBet.id,
        userId: user.claims.sub,
        username: userFull?.firstName || "You",
        multiplier: currentMultiplier,
        profit
      });
      
      res.json(updatedBet);
    } catch (err) {
      res.status(500).json({ message: "Internal Error" });
    }
  });

  return httpServer;
}
