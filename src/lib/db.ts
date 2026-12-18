import { PrismaClient } from "@/generated/prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { databaseUrl } from "../../prisma/database-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function create() {
  // ডাটাবেস সেট না থাকলেও বিল্ড চলবে (Docker/Hostinger-এর বিল্ডে); তখন শুধু কোয়েরির সময় এরর হবে
  const url = databaseUrl() || "mysql://not-configured@127.0.0.1:3306/set_DB_HOST_DB_NAME_DB_USER_DB_PASSWORD";
  // Hostinger শেয়ার্ড হোস্টিং-এ কানেকশন সীমিত — ছোট পুল
  const u = new URL(url);
  if (!u.searchParams.has("connectionLimit")) u.searchParams.set("connectionLimit", process.env.DB_POOL || "5");
  const adapter = new PrismaMariaDb(u.toString());
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? create();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
