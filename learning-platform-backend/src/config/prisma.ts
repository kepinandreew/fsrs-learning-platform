import { PrismaClient } from '@prisma/client';
import { env } from './env';

/**
 * Pada Vercel Serverless, Supabase Session Pooler (:5432) terbatas 15 koneksi dan mudah penuh.
 * Otomatis arahkan ke Transaction Pooler (:6543) + pgbouncer=true&connection_limit=1.
 */
export function resolveRuntimeDatabaseUrl(rawUrl: string, isServerless = Boolean(process.env.VERCEL)): string {
  if (!isServerless) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname.endsWith('.pooler.supabase.com')) {
      if (parsed.port === '5432' || !parsed.port) parsed.port = '6543';
      parsed.searchParams.set('pgbouncer', 'true');
      parsed.searchParams.set('connection_limit', '1');
      return parsed.toString();
    }
  } catch {
    return rawUrl;
  }
  return rawUrl;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasources: { db: { url: resolveRuntimeDatabaseUrl(env.DATABASE_URL) } },
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

globalForPrisma.prisma = prisma;
