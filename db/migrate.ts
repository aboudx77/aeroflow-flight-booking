import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });
dotenv.config();

/**
 * Programmatic migration script for Neon PostgreSQL.
 * Ensures the `vector` extension is enabled and applies all pending migrations from ./drizzle
 */
export async function runMigrations() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not defined.');
  }

  const sql = neon(databaseUrl);
  const db = drizzle(sql);

  console.log('⚡ Enabling pgvector extension if not already enabled...');
  await sql`CREATE EXTENSION IF NOT EXISTS vector;`;
  console.log('✓ pgvector extension verified.');

  console.log('🚀 Running Drizzle migrations from ./drizzle...');
  await migrate(db, { migrationsFolder: './drizzle' });
  console.log('✓ All migrations applied successfully!');
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Migration completed.');
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exitCode = 1;
    });
}
