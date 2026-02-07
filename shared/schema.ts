import { pgTable, text, serial, integer, boolean, timestamp, doublePrecision, varchar, uuid } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { users } from "./models/auth";

export * from "./models/auth";

// === TABLE DEFINITIONS ===

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull().unique(), // One wallet per user
  balance: integer("balance").notNull().default(100000), // Start with 1000.00 units (cents)
});

export const games = pgTable("games", {
  id: serial("id").primaryKey(),
  status: text("status").notNull(), // 'waiting', 'flying', 'crashed'
  crashPoint: doublePrecision("crash_point"), // Null until crashed (or determined at start but hidden)
  startTime: timestamp("start_time"),
  crashedAt: timestamp("crashed_at"),
  serverSeed: text("server_seed").notNull(),
  clientSeed: text("client_seed").notNull(),
  nonce: doublePrecision("nonce").notNull(),
});

export const bets = pgTable("bets", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(), // References users.id from auth
  gameId: integer("game_id").notNull(),
  amount: integer("amount").notNull(), // In cents/units
  multiplier: doublePrecision("multiplier"), // Cashout multiplier
  profit: integer("profit"), // Profit amount
  autoCashout: doublePrecision("auto_cashout"), // Auto cashout setting
  status: text("status").notNull().default("active"), // 'active', 'won', 'lost'
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===
export const walletsRelations = relations(wallets, ({ one }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
}));

export const betsRelations = relations(bets, ({ one }) => ({
  user: one(users, {
    fields: [bets.userId],
    references: [users.id],
  }),
  game: one(games, {
    fields: [bets.gameId],
    references: [games.id],
  }),
}));

export const gamesRelations = relations(games, ({ many }) => ({
  bets: many(bets),
}));

// === BASE SCHEMAS ===
export const insertGameSchema = createInsertSchema(games).omit({ id: true });
export const insertBetSchema = createInsertSchema(bets).omit({ id: true, createdAt: true, profit: true, status: true });
export const insertWalletSchema = createInsertSchema(wallets).omit({ id: true });

// === EXPLICIT API CONTRACT TYPES ===
export type Game = typeof games.$inferSelect;
export type Bet = typeof bets.$inferSelect;
export type Wallet = typeof wallets.$inferSelect;
export type InsertBet = z.infer<typeof insertBetSchema>;

// Request types
export type PlaceBetRequest = {
  amount: number;
  autoCashout?: number;
};

export type CashoutRequest = {
  gameId: number;
};

// Response types
export type GameStateResponse = {
  id: number;
  status: string;
  multiplier: number;
  startTime?: string;
  nextRoundIn?: number; // Seconds until next round
};

export interface BetResponse extends Bet {
  username?: string;
}

// WS Types
export const WS_EVENTS = {
  GAME_STATE: 'game_state',
  BET_PLACED: 'bet_placed',
  CASHOUT: 'cashout',
  PLAYER_JOINED: 'player_joined',
  PLAYER_LEFT: 'player_left',
  ERROR: 'error'
} as const;
