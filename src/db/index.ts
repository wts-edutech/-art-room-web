import { drizzle } from 'drizzle-orm/d1';
import { getRequestContext } from '@cloudflare/next-on-pages';

export function getDb() {
  const env = getRequestContext().env;
  if (!env || !env.DB) {
    throw new Error('D1 Database binding not found. Please ensure you are running with next-on-pages or wrangler.');
  }
  return drizzle(env.DB);
}
