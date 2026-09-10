import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();

import { neon, Pool } from '@neondatabase/serverless';
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http';
import { drizzle as drizzleServerless } from 'drizzle-orm/neon-serverless';
import * as schema from './schema';

// HTTP-based client: Ultra-fast for Serverless / Edge functions and read-heavy routes
let dbHttpInstance: ReturnType<typeof drizzleHttp<typeof schema>> | null = null;

export function getDb() {
  if (!dbHttpInstance) {
    const url = process.env.DATABASE_URL || '';
    const sql = neon(url);
    dbHttpInstance = drizzleHttp(sql, { schema });
  }
  return dbHttpInstance;
}

export const db = new Proxy(
  {} as ReturnType<typeof drizzleHttp<typeof schema>>,
  {
    get(_target, prop, receiver) {
      const instance = getDb();
      const value = Reflect.get(instance, prop, receiver);
      if (typeof value === 'function') {
        return value.bind(instance);
      }
      return value;
    },
  }
);

// Pool-based WebSocket client: Required for interactive multi-statement transactions (e.g. Stripe Webhooks)
let poolInstance: Pool | null = null;
let dbPoolInstance: ReturnType<typeof drizzleServerless<typeof schema>> | null = null;

export function getDbPool() {
  if (!dbPoolInstance) {
    const url = process.env.DATABASE_URL || '';
    poolInstance = new Pool({ connectionString: url });
    dbPoolInstance = drizzleServerless(poolInstance, { schema });
  }
  return dbPoolInstance;
}

export const dbPool = new Proxy(
  {} as ReturnType<typeof drizzleServerless<typeof schema>>,
  {
    get(_target, prop, receiver) {
      const instance = getDbPool();
      const value = Reflect.get(instance, prop, receiver);
      if (typeof value === 'function') {
        return value.bind(instance);
      }
      return value;
    },
  }
);

export { schema };
export default db;
