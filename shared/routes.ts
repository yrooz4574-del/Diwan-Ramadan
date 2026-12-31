import { z } from 'zod';
import { insertGameSessionSchema, gameSessions } from './schema';

export const api = {
  sessions: {
    create: {
      method: 'POST' as const,
      path: '/api/sessions' as const,
      input: insertGameSessionSchema,
      responses: {
        201: z.custom<typeof gameSessions.$inferSelect>(),
        400: z.object({ message: z.string() }),
      },
    },
    list: {
      method: 'GET' as const,
      path: '/api/sessions' as const,
      responses: {
        200: z.array(z.custom<typeof gameSessions.$inferSelect>()),
      },
    },
  }
};
