import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userPreferences = pgTable("user_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  teamAName: text("team_a_name").default("الفريق الأول").notNull(),
  teamBName: text("team_b_name").default("الفريق الثاني").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userQuestionOverrides = pgTable(
  "user_question_overrides",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    episodeNumber: integer("episode_number").notNull(),
    questionId: integer("question_id").notNull(),
    text: text("text"),
    options: jsonb("options").$type<string[]>(),
    correctAnswer: integer("correct_answer"),
    category: text("category"),
    isHidden: boolean("is_hidden").default(false).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_ep_q_unique").on(
      table.userId,
      table.episodeNumber,
      table.questionId
    ),
  ]
);

export const userCustomQuestions = pgTable("user_custom_questions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  episodeNumber: integer("episode_number").notNull(),
  text: text("text").notNull(),
  options: jsonb("options").$type<string[]>().notNull(),
  correctAnswer: integer("correct_answer").notNull(),
  category: text("category").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const gameSessions = pgTable("game_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  episodeNumber: integer("episode_number"),
  teamAName: text("team_a_name").default("الفريق الأول").notNull(),
  teamBName: text("team_b_name").default("الفريق الثاني").notNull(),
  teamAScore: integer("team_a_score").notNull(),
  teamBScore: integer("team_b_score").notNull(),
  winningTeam: text("winning_team"),
  completedAt: text("completed_at").notNull(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});
export const insertGameSessionSchema = createInsertSchema(gameSessions).omit({
  id: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertGameSession = z.infer<typeof insertGameSessionSchema>;
export type GameSession = typeof gameSessions.$inferSelect;

export interface Question {
  id: number;
  text: string;
  options: string[];
  correctAnswer: number;
  category?: string;
  isEdited?: boolean;
  [key: string]: unknown;
}

export interface Episode {
  id: number;
  number: number;
  title: string;
  questions: Question[];
  [key: string]: unknown;
}