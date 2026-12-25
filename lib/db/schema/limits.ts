import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { timestamps } from "./common";

/**
 * Fixed-window rate limit counters, shared by all server instances.
 * `key` is "<action>:<hashed subject>:<window start>", so one upsert counts a request.
 * Rows are useless after `expiresAt` and can be deleted at any time.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(1),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index("rate_limits_expires_at_idx").on(table.expiresAt)],
);
