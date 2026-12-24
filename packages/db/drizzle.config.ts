import path from "node:path";
import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";

config({ path: path.resolve(process.cwd(), "../../.env"), override: false });

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "mysql://campus:campus@127.0.0.1:3306/campus_market",
  },
  verbose: true,
  strict: true,
});