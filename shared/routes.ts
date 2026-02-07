import { z } from 'zod';
import { insertBetSchema, games, bets } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  })
};

export const api = {
  games: {
    current: {
      method: 'GET' as const,
      path: '/api/games/current' as const,
      responses: {
        200: z.object({
          id: z.number(),
          status: z.string(),
          multiplier: z.number(),
          startTime: z.string().optional(),
          timeLeft: z.number().optional()
        }),
      },
    },
    history: {
      method: 'GET' as const,
      path: '/api/games/history' as const,
      responses: {
        200: z.array(z.custom<typeof games.$inferSelect>()),
      },
    },
    bet: {
      method: 'POST' as const,
      path: '/api/games/bet' as const,
      input: z.object({
        amount: z.number().min(1),
        autoCashout: z.number().min(1.01).optional(),
      }),
      responses: {
        201: z.custom<typeof bets.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
      },
    },
    cashout: {
      method: 'POST' as const,
      path: '/api/games/cashout' as const,
      input: z.object({
        gameId: z.number(),
      }),
      responses: {
        200: z.custom<typeof bets.$inferSelect>(),
        400: errorSchemas.validation,
        404: errorSchemas.notFound,
      },
    },
  },
  user: {
    balance: {
      method: 'GET' as const,
      path: '/api/user/balance' as const,
      responses: {
        200: z.object({ balance: z.number() }), // Mock balance for now or derive from bets
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
