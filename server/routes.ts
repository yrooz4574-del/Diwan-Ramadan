import type { Express, Request, Response, NextFunction } from "express";
import type { Server } from "http";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { db, pool } from "./db";
import {
  users,
  userPreferences,
  userQuestionOverrides,
  userCustomQuestions,
  gameSessions,
} from "@shared/schema";

declare module "express-session" {
  interface SessionData {
    userId?: number;
  }
}

const PgSession = connectPgSimple(session);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const userId = req.session?.userId;
  if (!userId) {
    return res.status(401).json({ message: "يجب تسجيل الدخول أولاً." });
  }
  return next();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const sessionSecret =
    process.env.SESSION_SECRET || "diwan-ramadan-dev-secret-change-me";
  const isProduction = process.env.NODE_ENV === "production";

  app.use(
    session({
      store: new PgSession({
        pool,
        createTableIfMissing: false,
      }),
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      proxy: true,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
        maxAge: 1000 * 60 * 60 * 24 * 7,
      },
    })
  );

  // --- المصادقة ---
  app.post("/api/auth/register", async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");

      if (username.length < 3 || password.length < 6) {
        return res.status(400).json({
          message:
            "اسم المستخدم يجب أن يكون 3 أحرف على الأقل وكلمة المرور 6 أحرف على الأقل.",
        });
      }

      const existing = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (existing.length > 0) {
        return res.status(409).json({ message: "اسم المستخدم مستخدم مسبقاً." });
      }

      const passwordHash = hashPassword(password);
      const [created] = await db
        .insert(users)
        .values({ username, passwordHash })
        .returning({ id: users.id, username: users.username });

      await db
        .insert(userPreferences)
        .values({
          userId: created.id,
          teamAName: "الفريق الأول",
          teamBName: "الفريق الثاني",
        })
        .onConflictDoNothing();

      req.session.userId = created.id;
      return req.session.save((err) => {
        if (err) {
          console.error("Session save error (register):", err);
          return res.status(500).json({ message: "تعذر حفظ الجلسة." });
        }
        return res.status(201).json({ user: created });
      });
    } catch (err) {
      console.error("Register error:", err);
      return res.status(500).json({ message: "تعذر إنشاء الحساب." });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim();
      const password = String(req.body?.password || "");

      if (!username || !password) {
        return res
          .status(400)
          .json({ message: "يرجى إدخال اسم المستخدم وكلمة المرور." });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (!user || !verifyPassword(password, user.passwordHash)) {
        return res
          .status(401)
          .json({ message: "بيانات تسجيل الدخول غير صحيحة." });
      }

      req.session.userId = user.id;
      return req.session.save((err) => {
        if (err) {
          console.error("Session save error (login):", err);
          return res.status(500).json({ message: "تعذر حفظ الجلسة." });
        }
        return res.json({ user: { id: user.id, username: user.username } });
      });
    } catch (err) {
      console.error("Login error:", err);
      return res.status(500).json({ message: "تعذر تسجيل الدخول." });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy(() => {
      res.clearCookie("connect.sid", {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
      });
      return res.json({ ok: true });
    });
  });

  app.get("/api/auth/me", async (req, res) => {
    const userId = req.session?.userId;
    if (!userId) {
      return res.json({ user: null });
    }

    const [user] = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    return res.json({ user: user ?? null });
  });

  // --- تفضيلات أسماء الفريقين الخاصة بالمستخدم ---
  async function handleGetTeams(req: Request, res: Response) {
    try {
      res.setHeader("Cache-Control", "no-store");
      const userId = req.session.userId!;
      const [prefs] = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId))
        .limit(1);

      return res.json({
        teamAName: prefs?.teamAName ?? "الفريق الأول",
        teamBName: prefs?.teamBName ?? "الفريق الثاني",
      });
    } catch (err) {
      console.error("Get teams error:", err);
      return res.status(500).json({ message: "تعذر جلب أسماء الفرق." });
    }
  }

  async function handleUpdateTeams(req: Request, res: Response) {
    try {
      res.setHeader("Cache-Control", "no-store");
      const userId = req.session.userId!;
      const teamAName =
        String(req.body?.teamAName || "الفريق الأول").trim() || "الفريق الأول";
      const teamBName =
        String(req.body?.teamBName || "الفريق الثاني").trim() || "الفريق الثاني";

      console.log("Updating teams:", {
        userId,
        teamAName,
        teamBName,
        method: req.method,
      });

      const existing = await db
        .select({ id: userPreferences.id })
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId))
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(userPreferences)
          .set({ teamAName, teamBName, updatedAt: new Date() })
          .where(eq(userPreferences.userId, userId));
      } else {
        await db.insert(userPreferences).values({
          userId,
          teamAName,
          teamBName,
        });
      }

      return res.json({ teamAName, teamBName });
    } catch (err) {
      console.error("Update teams error:", err);
      return res.status(500).json({ message: "تعذر حفظ أسماء الفرق." });
    }
  }

  app.get("/api/preferences/teams", requireAuth, handleGetTeams);
  app.patch("/api/preferences/teams", requireAuth, handleUpdateTeams);
  app.put("/api/preferences/teams", requireAuth, handleUpdateTeams);

  // --- الأسئلة والتعديلات المعزولة لكل مستخدم ---
  app.get("/api/questions/me", requireAuth, async (req, res) => {
    const userId = req.session.userId!;
    const [overrides, customQuestions] = await Promise.all([
      db
        .select()
        .from(userQuestionOverrides)
        .where(eq(userQuestionOverrides.userId, userId)),
      db
        .select()
        .from(userCustomQuestions)
        .where(eq(userCustomQuestions.userId, userId)),
    ]);

    return res.json({ overrides, customQuestions });
  });

  app.put(
    "/api/questions/overrides/:episodeNumber/:questionId",
    requireAuth,
    async (req, res) => {
      const userId = req.session.userId!;
      const episodeNumber = Number(req.params.episodeNumber);
      const questionId = Number(req.params.questionId);

      if (!Number.isInteger(episodeNumber) || !Number.isInteger(questionId)) {
        return res
          .status(400)
          .json({ message: "رقم الحلقة أو السؤال غير صحيح." });
      }

      const text = req.body?.text !== undefined ? String(req.body.text) : null;
      const options = Array.isArray(req.body?.options)
        ? req.body.options.map((o: unknown) => String(o))
        : null;
      const correctAnswer =
        req.body?.correctAnswer !== undefined && req.body?.correctAnswer !== null
          ? Number(req.body.correctAnswer)
          : null;
      const category =
        req.body?.category !== undefined ? String(req.body.category) : null;
      const isHidden = Boolean(req.body?.isHidden ?? false);

      const existing = await db
        .select({ id: userQuestionOverrides.id })
        .from(userQuestionOverrides)
        .where(
          and(
            eq(userQuestionOverrides.userId, userId),
            eq(userQuestionOverrides.episodeNumber, episodeNumber),
            eq(userQuestionOverrides.questionId, questionId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        const [updated] = await db
          .update(userQuestionOverrides)
          .set({
            text,
            options,
            correctAnswer,
            category,
            isHidden,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(userQuestionOverrides.userId, userId),
              eq(userQuestionOverrides.episodeNumber, episodeNumber),
              eq(userQuestionOverrides.questionId, questionId)
            )
          )
          .returning();

        return res.json({ override: updated });
      }

      const [created] = await db
        .insert(userQuestionOverrides)
        .values({
          userId,
          episodeNumber,
          questionId,
          text,
          options,
          correctAnswer,
          category,
          isHidden,
        })
        .returning();

      return res.status(201).json({ override: created });
    }
  );

  app.delete(
    "/api/questions/overrides/:episodeNumber/:questionId",
    requireAuth,
    async (req, res) => {
      const userId = req.session.userId!;
      const episodeNumber = Number(req.params.episodeNumber);
      const questionId = Number(req.params.questionId);

      if (!Number.isInteger(episodeNumber) || !Number.isInteger(questionId)) {
        return res
          .status(400)
          .json({ message: "رقم الحلقة أو السؤال غير صحيح." });
      }

      await db
        .delete(userQuestionOverrides)
        .where(
          and(
            eq(userQuestionOverrides.userId, userId),
            eq(userQuestionOverrides.episodeNumber, episodeNumber),
            eq(userQuestionOverrides.questionId, questionId)
          )
        );

      return res.json({ ok: true });
    }
  );

  app.post("/api/questions/custom", requireAuth, async (req, res) => {
    const userId = req.session.userId!;
    const episodeNumber = Number(req.body?.episodeNumber);
    const text = String(req.body?.text || "").trim();
    const options = Array.isArray(req.body?.options)
      ? req.body.options.map((o: unknown) => String(o).trim()).filter(Boolean)
      : [];
    const correctAnswer = Number(req.body?.correctAnswer);
    const category = String(req.body?.category || "عام").trim() || "عام";

    if (
      !Number.isInteger(episodeNumber) ||
      !text ||
      options.length < 2 ||
      !Number.isInteger(correctAnswer)
    ) {
      return res.status(400).json({ message: "بيانات السؤال المخصص غير مكتملة." });
    }

    const [created] = await db
      .insert(userCustomQuestions)
      .values({
        userId,
        episodeNumber,
        text,
        options,
        correctAnswer,
        category,
      })
      .returning();

    return res.status(201).json({ question: created });
  });

  app.post("/api/questions/custom/bulk", requireAuth, async (req, res) => {
    const userId = req.session.userId!;
    const episodeNumber = Number(req.body?.episodeNumber);
    const rawQuestions = Array.isArray(req.body?.questions)
      ? req.body.questions
      : [];

    if (!Number.isInteger(episodeNumber) || rawQuestions.length === 0) {
      return res
        .status(400)
        .json({ message: "رقم الحلقة أو قائمة الأسئلة غير صحيحة." });
    }

    const rows = rawQuestions
      .map((q: any) => {
        const options = Array.isArray(q?.options)
          ? q.options.map((o: unknown) => String(o).trim()).filter(Boolean)
          : [];
        const rawCorrect = Number(q?.correctAnswer ?? 0);
        const correctAnswer =
          Number.isInteger(rawCorrect) &&
          rawCorrect >= 0 &&
          rawCorrect < options.length
            ? rawCorrect
            : 0;

        return {
          userId,
          episodeNumber,
          text: String(q?.text || "").trim(),
          options,
          correctAnswer,
          category: String(q?.category || "عام").trim() || "عام",
        };
      })
      .filter((r: any) => r.text && r.options.length >= 2);

    if (rows.length === 0) {
      return res
        .status(400)
        .json({ message: "لا توجد أسئلة صالحة للاستيراد." });
    }

    const inserted = await db
      .insert(userCustomQuestions)
      .values(rows)
      .returning();

    return res.status(201).json({ count: inserted.length, questions: inserted });
  });

  app.delete("/api/questions/custom/:id", requireAuth, async (req, res) => {
    const userId = req.session.userId!;
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: "معرف السؤال غير صحيح." });
    }

    await db
      .delete(userCustomQuestions)
      .where(
        and(
          eq(userCustomQuestions.id, id),
          eq(userCustomQuestions.userId, userId)
        )
      );

    return res.json({ ok: true });
  });

  // --- جلسات اللعب (متوافقة مع @shared/routes ومعزولة للمستخدم عند تسجيل الدخول) ---
  app.post(api.sessions.create.path, async (req, res) => {
    try {
      const input = api.sessions.create.input.parse(req.body);
      const userId = req.session?.userId;

      if (userId) {
        const [created] = await db
          .insert(gameSessions)
          .values({
            ...input,
            userId,
          })
          .returning();
        return res.status(201).json(created);
      }

      const sessionRow = await storage.createGameSession(input);
      return res.status(201).json(sessionRow);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.get(api.sessions.list.path, async (req, res) => {
    const userId = req.session?.userId;
    if (userId) {
      const rows = await db
        .select()
        .from(gameSessions)
        .where(eq(gameSessions.userId, userId))
        .orderBy(desc(gameSessions.id));
      return res.json(rows);
    }

    const sessions = await storage.getGameSessions();
    return res.json(sessions);
  });

  return httpServer;
}
