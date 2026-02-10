import { createHash, randomBytes } from 'crypto';
import { storage } from './storage';
import { WebSocket, WebSocketServer } from 'ws';
import { WS_EVENTS, type Game, type Bet } from '@shared/schema';

// Configuration
const CONFIG = {
  WAITING_TIME_MS: 10000,
  TICK_RATE_MS: 100,
  K_GROWTH: 0.00006,
  HOUSE_EDGE: 0.04, // 4% chance to crash instantly? Or just part of algorithm.
};

export class GameEngine {
  private currentGame: Game | null = null;
  private status: 'waiting' | 'flying' | 'crashed' = 'waiting';
  private multiplier: number = 1.00;
  private startTime: number = 0;
  private crashPoint: number = 0;
  private wss: WebSocketServer | null = null;
  private tickInterval: NodeJS.Timeout | null = null;
  private nextRoundTime: number = 0;

  constructor() {
    this.init();
  }

  setWss(wss: WebSocketServer) {
    this.wss = wss;
  }

  private broadcast(type: string, payload: any) {
    if (!this.wss) return;
    const message = JSON.stringify({ type, payload });
    this.wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  public emit(type: string, payload: any) {
    this.broadcast(type, payload);
  }

  async init() {
    // Check if there's an unfinished game in DB? 
    // For MVP, just start fresh.
    this.startWaiting();
  }

  private async generateCrashPoint(): Promise<number> {
    // Provably fair simplified
    const serverSeed = randomBytes(32).toString('hex');
    const clientSeed = "public_seed_deepdive"; 
    const nonce = Date.now();
    
    const hash = createHash('sha256')
      .update(serverSeed + clientSeed + nonce)
      .digest('hex');
      
    // 1% chance of instant crash (1.00x)
    if (parseInt(hash.slice(0, 5), 16) % 100 === 0) {
      return 1.00;
    }
    
    const h = parseInt(hash.slice(0, 13), 16);
    const e = Math.pow(2, 52);
    const result = Math.floor((100 * e - h) / (e - h));
    
    return Math.max(100, result) / 100;
  }

  private async startWaiting() {
    this.status = 'waiting';
    this.multiplier = 1.00;
    this.nextRoundTime = Date.now() + CONFIG.WAITING_TIME_MS;
    
    // Create new game in DB
    const serverSeed = randomBytes(32).toString('hex');
    this.crashPoint = await this.generateCrashPoint();
    
    this.currentGame = await storage.createGame({
      status: 'waiting',
      serverSeed,
      clientSeed: "public_seed",
      nonce: Date.now(),
      crashPoint: this.crashPoint, // We store it, but client shouldn't see it via API until crash
      startTime: new Date(),
    });
    
    if (this.currentGame) {
      console.log(`[Game] Started Waiting. Next game ID: ${this.currentGame.id}. Crash Point: ${this.crashPoint}x`);
    }
    
    this.broadcast(WS_EVENTS.GAME_STATE, this.getState());
    
    // Spawn Bots
    this.spawnBots();

    setTimeout(() => this.startFlying(), CONFIG.WAITING_TIME_MS);
  }

  private async spawnBots() {
    // Ensure bot users exist
    const botNames = ['CaptainNemo', 'DeepDiver', 'ScubaSteve', 'AquaMan', 'Mermaid', 'Kraken', 'Poseidon', 'SharkBait'];
    const bots: string[] = [];
    
    for (const name of botNames) {
      // Very inefficient to check every time, but fine for MVP with few bots
      // We assume bots have IDs like 'bot_CaptainNemo'
      const botId = `bot_${name}`;
      let user = await storage.getUser(botId);
      if (!user) {
        // Create fake user
        try {
          await storage.createUser({
             id: botId,
             email: `${name}@deepdive.bot`,
             firstName: name,
             lastName: 'Bot',
             profileImageUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
          } as any); // Force cast as schema might differ slightly from replit auth
        } catch (e) { console.error("Bot creation error", e); }
      }
      bots.push(botId);
    }
    
    // Pick random bots
    const numBots = Math.floor(Math.random() * 5) + 3; // 3-8 bots
    const selectedBots = bots.sort(() => 0.5 - Math.random()).slice(0, numBots);
    
    for (const botId of selectedBots) {
      // Place bet
      const amount = (Math.floor(Math.random() * 100) + 10) * 100; // 10-100 units
      const autoCashout = 1 + (Math.random() * 5); // 1.00x - 6.00x target (random)
      
      try {
        if (!this.currentGame) continue;
        await storage.placeBet({
          userId: botId,
          gameId: this.currentGame.id,
          amount,
          autoCashout: parseFloat(autoCashout.toFixed(2)),
          status: 'active'
        } as any);
        
        // Broadcast bet
        this.broadcast(WS_EVENTS.BET_PLACED, { 
          username: botId.replace('bot_', ''), 
          amount, 
          avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${botId.replace('bot_', '')}`
        });
      } catch (e) { console.error("Bot bet error", e); }
    }
  }

  private startFlying() {
    this.status = 'flying';
    this.startTime = Date.now();
    this.multiplier = 1.00;
    
    if (this.currentGame) {
      storage.updateGameStatus(this.currentGame.id, 'flying');
    }
    
    console.log(`[Game] Flying!`);
    
    this.tickInterval = setInterval(() => this.tick(), CONFIG.TICK_RATE_MS);
  }

  private async tick() {
    const elapsed = Date.now() - this.startTime;
    
    // M(t) = e^(k * t)
    this.multiplier = Math.pow(Math.E, CONFIG.K_GROWTH * elapsed);
    
    if (this.multiplier >= this.crashPoint) {
      this.multiplier = this.crashPoint;
      this.crash();
    } else {
      // Check auto-cashouts
      if (this.currentGame) {
        const bets = await storage.getBetsForGame(this.currentGame.id);
        for (const bet of bets) {
          if (bet.status === 'active' && bet.autoCashout && this.multiplier >= bet.autoCashout) {
            const roundedMultiplier = Number(bet.autoCashout.toFixed(2));
            const profit = Math.floor(bet.amount * roundedMultiplier);
            await storage.cashOutBet(bet.id, roundedMultiplier, profit);
            await storage.updateBalance(bet.userId, profit);
            
            // Broadcast cashout
            const user = await storage.getUser(bet.userId);
            this.broadcast(WS_EVENTS.CASHOUT, {
              id: bet.id,
              userId: bet.userId,
              username: user?.firstName || (bet.userId.startsWith('bot_') ? bet.userId.replace('bot_', '') : "Player"),
              multiplier: roundedMultiplier,
              profit
            });
          }
        }
      }
      
      this.broadcast(WS_EVENTS.GAME_STATE, this.getState());
    }
  }

  private async crash() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    
    this.status = 'crashed';
    console.log(`[Game] Crashed at ${this.multiplier.toFixed(2)}x`);
    
    if (this.currentGame) {
      await storage.updateGameStatus(
        this.currentGame.id, 
        'crashed', 
        this.multiplier, 
        new Date()
      );
      
      // Mark all non-cashed-out bets as lost
      await storage.failActiveBets(this.currentGame.id);
    }
    
    this.broadcast(WS_EVENTS.GAME_STATE, this.getState());
    
    // Restart loop
    setTimeout(() => this.startWaiting(), 3000); // 3s cooldown
  }

  public getState() {
    return {
      id: this.currentGame?.id || 0,
      status: this.status,
      multiplier: this.multiplier,
      startTime: this.startTime,
      timeLeft: Math.max(0, (this.nextRoundTime - Date.now()) / 1000)
    };
  }
  
  public getCurrentGameId() {
    return this.currentGame?.id;
  }
  
  public getStatus() {
    return this.status;
  }
  
  public getMultiplier() {
    return this.multiplier;
  }
}

export const gameEngine = new GameEngine();
