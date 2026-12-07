import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * اتصال قاعدة البيانات — يعمل تلقائيًا مع:
 * - Neon (عند النشر على Vercel): يتعرف على نطاق neon.tech ويفعّل SSL والاتصال المجمّع
 * - PostgreSQL محلي أثناء التطوير
 * يقبل أيًا من أسماء المتغيرات الشائعة التي توفرها Neon/Vercel.
 */
export const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.NEON_DATABASE_URL ||
  process.env.DATABASE_POSTGRES_URL ||
  "";

export const isNeon = /neon\.tech|neon\.build/.test(databaseUrl);
export const isVercel = !!process.env.VERCEL;

if (!databaseUrl && process.env.NODE_ENV === "production" && !process.env.NEXT_PHASE) {
  // لا نرمي خطأ أثناء البناء؛ ستفشل طلبات API فقط برسالة واضحة إن غاب المتغير
  console.warn("[db] DATABASE_URL غير مضبوط — أضفه في إعدادات Vercel (Neon connection string)");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

const needsSsl = isNeon || /sslmode=require/.test(databaseUrl);

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    // على بيئات Serverless (Vercel/Neon) اتصال واحد لكل نسخة يمنع استنفاد الاتصالات
    max: isVercel ? 1 : 10,
    idleTimeoutMillis: isVercel ? 10_000 : 30_000,
    connectionTimeoutMillis: 15_000,
  });

globalForDb.__arenaNextJsPostgresqlPool = pool;

export const db = drizzle(pool);
