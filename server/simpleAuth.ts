import session from "express-session";
import type { Express, Request, RequestHandler, Response } from "express";
import { randomUUID } from "crypto";
import { z } from "zod";
import { storage } from "./storage";
import type { User } from "@shared/models/auth";

declare module "express-session" {
  interface SessionData {
    userId?: string;
  }
}

export interface AuthenticatedRequest extends Request {
  authUser: User;
}

const loginSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(3, "Nickname must be at least 3 characters")
    .max(24, "Nickname must be at most 24 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Nickname can contain letters, numbers, and underscores only"),
});

export function setupSimpleAuth(app: Express): void {
  const isProduction = process.env.NODE_ENV === "production";
  const sessionSecret = process.env.SESSION_SECRET;
  if (isProduction && !sessionSecret) {
    throw new Error("SESSION_SECRET must be set in production");
  }

  app.set("trust proxy", 1);
  app.use(
    session({
      secret: sessionSecret || "dev-only-session-secret",
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  const user = await storage.getUser(userId);
  if (!user) {
    req.session.destroy(() => {});
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  (req as AuthenticatedRequest).authUser = user;
  next();
};

export function getSessionUserId(req: Request): string | undefined {
  return req.session.userId;
}

export function registerSimpleAuthRoutes(app: Express): void {
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0]?.message || "Invalid nickname" });
      return;
    }

    const nickname = parsed.data.nickname;
    const existing = await storage.getUserByUsername(nickname);

    const user =
      existing ??
      (await storage.createUser({
        id: randomUUID(),
        email: null,
        firstName: nickname,
        lastName: null,
        profileImageUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(nickname)}`,
      }));

    req.session.userId = user.id;
    res.json(user);
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    req.session.destroy((err) => {
      if (err) {
        res.status(500).json({ message: "Failed to logout" });
        return;
      }
      res.json({ ok: true });
    });
  });

  app.get("/api/auth/user", requireAuth, async (req: Request, res: Response) => {
    const user = (req as AuthenticatedRequest).authUser;
    res.json(user);
  });
}
