import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import mysql from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema";

let rootEnvLoaded = false;

function findRootDir() {
  const candidates = [
    path.resolve(process.cwd(), "../.."),
    process.cwd(),
    path.resolve(process.cwd(), "../../.."),
  ];
  return (
    candidates.find(
      (candidate) =>
        fs.existsSync(path.join(candidate, "pnpm-workspace.yaml")) ||
        fs.existsSync(path.join(candidate, "package.json")),
    ) ?? process.cwd()
  );
}

export function loadRootEnv() {
  if (rootEnvLoaded) return;
  rootEnvLoaded = true;
  const root = findRootDir();
  config({ path: path.join(root, ".env"), override: false });
  config({ path: path.join(root, ".env.local"), override: false });
}

// Next 开发环境会重复加载路由模块，整个 Node 进程共用连接池。
const shared = globalThis as typeof globalThis & { campusMarketPool?: mysql.Pool };
let database: MySql2Database<typeof schema> | undefined;

export function getPool(): mysql.Pool {
  if (!shared.campusMarketPool) {
    loadRootEnv();
    const uri = process.env.DATABASE_URL;
    if (!uri) throw new Error("DATABASE_URL 未配置，请复制 .env.example 为 .env");
    shared.campusMarketPool = mysql.createPool({
      uri,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      timezone: "Z",
      charset: "utf8mb4",
      allowPublicKeyRetrieval: true,
    });
  }
  return shared.campusMarketPool;
}

export function getDb(): MySql2Database<typeof schema> {
  if (!database) {
    database = drizzle(getPool(), { schema, mode: "default" });
  }
  return database;
}

export async function closeDb() {
  const pool = shared.campusMarketPool;
  shared.campusMarketPool = undefined;
  database = undefined;
  await pool?.end();
}

export { schema };
export * from "./schema";
export { drizzle };
