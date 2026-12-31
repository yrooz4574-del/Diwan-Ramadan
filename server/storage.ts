import { db } from "./db";
import { gameSessions, type InsertGameSession, type GameSession } from "@shared/schema";

export interface IStorage {
  createGameSession(session: InsertGameSession): Promise<GameSession>;
  getGameSessions(): Promise<GameSession[]>;
}

export class DatabaseStorage implements IStorage {
  async createGameSession(session: InsertGameSession): Promise<GameSession> {
    const [newSession] = await db.insert(gameSessions).values(session).returning();
    return newSession;
  }

  async getGameSessions(): Promise<GameSession[]> {
    return await db.select().from(gameSessions);
  }
}

export const storage = new DatabaseStorage();
