import 'server-only';
import postgres from 'postgres';

let pool: ReturnType<typeof postgres> | undefined;
export function database() {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  return pool ??= postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 5 });
}
