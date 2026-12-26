import path from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

loadEnv({ path: path.resolve(process.cwd(), "../../.env"), override: false });
loadEnv({ path: path.resolve(process.cwd(), "../../.env.local"), override: false });

const nextConfig: NextConfig = {
  devIndicators: false,
  transpilePackages: ["@campus/db", "@campus/shared"],
  serverExternalPackages: ["mysql2", "sharp", "minio", "nodemailer", "bcryptjs"],
  eslint: { ignoreDuringBuilds: true },
  env: {
    NEXT_PUBLIC_REALTIME_URL: process.env.NEXT_PUBLIC_REALTIME_URL ?? "",
    NEXT_PUBLIC_DEMO_MODE: process.env.NEXT_PUBLIC_DEMO_MODE ?? "true",
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  },
};

export default nextConfig;