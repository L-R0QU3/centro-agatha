import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";

export type Db = DrizzleD1Database<typeof schema>;

/** Cliente Drizzle sobre el binding D1 del Worker. */
export function createDb(d1: D1Database): Db {
  return drizzle(d1, { schema });
}

export { schema };
