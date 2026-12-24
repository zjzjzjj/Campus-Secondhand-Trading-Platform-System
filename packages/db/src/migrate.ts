import path from "node:path";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { closeDb, getDb, loadRootEnv } from "./client";

async function main() {
  loadRootEnv();
  const db = getDb();
  const migrationFolder = path.resolve(import.meta.dirname, "../drizzle");
  console.log("正在执行数据库迁移...");
  await migrate(db, { migrationsFolder: migrationFolder });
  console.log("数据库迁移完成");
  await closeDb();
}

main().catch((error) => {
  console.error("迁移失败", error);
  process.exit(1);
});