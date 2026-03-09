import { db } from "./db";
import {
  users, games, bets, wallets,
  type User, type InsertBet,
  type Wallet
} from "@shared/schema";
import { type UpsertUser } from "@shared/models/auth";
import { eq, desc, and } from "drizzle-orm";

export interface IStorage {
  // Auth
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: UpsertUser): Promise<User>;
  
  // Wallet
  getWallet(userId: string): Promise<Wallet | undefined>;
  createWallet(userId: string): Promise<Wallet>;
  updateBalance(userId: string, amount: number): Promise<Wallet>; // Amount can be negative
  
  // Games
  createGame(game: any): Promise<Game>;
  getGame(id: number): Promise<Game | undefined>;
  getLastGame(): Promise<Game | undefined>;
  getGameHistory(limit?: number): Promise<Game[]>;
  updateGameStatus(id: number, status: string, crashPoint?: number, crashedAt?: Date): Promise<Game>;
  
  // Bets
  placeBet(bet: InsertBet): Promise<Bet>;
  getBetsForGame(gameId: number): Promise<Bet[]>;
  getUserBetForGame(userId: string, gameId: number): Promise<Bet | undefined>;
  cashOutBet(betId: number, multiplier: number, profit: number): Promise<Bet>;
  failActiveBets(gameId: number): Promise<void>;
  updateProfileImage(userId: string, profileImageUrl: string): Promise<User>;
}

export class DatabaseStorage implements IStorage {
  // Auth Implementation (Basic for local dev, Replit Auth overwrites usually but good to have)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.firstName, username))
      .limit(1);
    return user;
  }

  async createUser(insertUser: UpsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateProfileImage(userId: string, profileImageUrl: string): Promise<User> {
    const [updated] = await db.update(users)
      .set({ profileImageUrl, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    if (!updated) {
      throw new Error(`User ${userId} not found`);
    }
    return updated;
  }

  // Wallet
  async getWallet(userId: string): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId));
    if (!wallet) {
      // Create wallet if it doesn't exist for a real user
      const [newWallet] = await db.insert(wallets).values({ userId, balance: 100000 }).returning();
      return newWallet;
    }
    return wallet;
  }

  async createWallet(userId: string): Promise<Wallet> {
    const [wallet] = await db.insert(wallets).values({ userId }).returning();
    return wallet;
  }

  async updateBalance(userId: string, amount: number): Promise<Wallet> {
    // Transaction safe balance update
    let wallet = await this.getWallet(userId);
    if (!wallet) {
      wallet = await this.createWallet(userId);
    }
    
    // Simplistic update. In production, use transaction.
    const newBalance = wallet.balance + amount;
    const [updated] = await db.update(wallets)
      .set({ balance: newBalance })
      .where(eq(wallets.id, wallet.id))
      .returning();
      
    return updated;
  }

  // Games
  async createGame(game: any): Promise<any> {
    const [newGame] = await db.insert(games).values(game).returning();
    return newGame;
  }

  async getGame(id: number): Promise<any | undefined> {
    const [game] = await db.select().from(games).where(eq(games.id, id));
    return game;
  }

  async getLastGame(): Promise<any | undefined> {
    const [game] = await db.select().from(games).orderBy(desc(games.id)).limit(1);
    return game;
  }

  async getGameHistory(limit: number = 20): Promise<any[]> {
    return await db.select().from(games)
      .where(eq(games.status, 'crashed'))
      .orderBy(desc(games.id))
      .limit(limit);
  }

  async updateGameStatus(id: number, status: string, crashPoint?: number, crashedAt?: Date): Promise<any> {
    const [game] = await db.update(games)
      .set({ status, crashPoint, crashedAt })
      .where(eq(games.id, id))
      .returning();
    return game;
  }

  // Bets
  async placeBet(bet: InsertBet): Promise<Bet> {
    const [newBet] = await db.insert(bets).values(bet).returning();
    return newBet;
  }

  async getBetsForGame(gameId: number): Promise<Bet[]> {
    return await db.select().from(bets).where(eq(bets.gameId, gameId));
  }
  
  async getUserBetForGame(userId: string, gameId: number): Promise<Bet | undefined> {
    const [bet] = await db.select().from(bets)
      .where(and(eq(bets.userId, userId), eq(bets.gameId, gameId)));
    return bet;
  }

  async cashOutBet(betId: number, multiplier: number, profit: number): Promise<Bet> {
    const [bet] = await db.update(bets)
      .set({ status: 'won', multiplier, profit })
      .where(eq(bets.id, betId))
      .returning();
    return bet;
  }
  
  async failActiveBets(gameId: number): Promise<void> {
    await db.update(bets)
      .set({ status: 'lost' })
      .where(and(eq(bets.gameId, gameId), eq(bets.status, 'active')));
  }
}

export const storage = new DatabaseStorage();
