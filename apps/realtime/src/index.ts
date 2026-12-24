import { createHash, timingSafeEqual } from "node:crypto";
import http from "node:http";
import { and, eq, gt } from "drizzle-orm";
import { Redis } from "ioredis";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { getDb, loadRootEnv, sessions, users } from "@campus/db";

loadRootEnv();

const PORT = Number(process.env.REALTIME_PORT ?? 4001);
const APP_ORIGIN = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const ALLOWED_ORIGINS = Array.from(
  new Set([
    APP_ORIGIN,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    ...(process.env.REALTIME_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  ]),
);
const INTERNAL_SECRET = process.env.REALTIME_INTERNAL_SECRET ?? "dev-realtime-secret";
const SESSION_COOKIE = "campus_session";

function parseCookies(header?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function authFromRequest(request: http.IncomingMessage | { headers: Record<string, string | string[] | undefined> }) {
  const cookieHeader = Array.isArray(request.headers.cookie)
    ? request.headers.cookie.join(";")
    : request.headers.cookie;
  const token = parseCookies(cookieHeader)[SESSION_COOKIE];
  if (!token) return null;
  const sessionId = hashToken(token);
  try {
    const rows = await getDb()
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        userId: users.id,
        name: users.name,
        role: users.role,
        status: users.status,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
      .limit(1);
    const row = rows[0];
    if (!row || row.status !== "active") return null;
    return row;
  } catch (error) {
    console.error("[realtime] 会话校验失败", error);
    return null;
  }
}

const httpServer = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, service: "campus-realtime" }));
    return;
  }

  if (req.method === "POST" && req.url === "/internal/emit") {
    const secret = String(req.headers["x-internal-secret"] ?? "");
    const expected = Buffer.from(INTERNAL_SECRET);
    const actual = Buffer.from(secret);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      res.writeHead(403, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "forbidden" }));
      return;
    }
    let body = "";
    for await (const chunk of req) body += chunk;
    try {
      const parsed = JSON.parse(body) as { room?: string; event?: string; payload?: unknown };
      if (!parsed.room || !parsed.event) throw new Error("room 和 event 必填");
      io.to(parsed.room).emit(parsed.event, parsed.payload ?? {});
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (error) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "bad request" }));
    }
    return;
  }

  res.writeHead(404, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: false, error: "not found" }));
});

const io = new Server(httpServer, {
  cors: {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new Error("CORS 不允许的来源"));
    },
    credentials: true,
  },
});

async function setupRedis() {
  if (!process.env.REDIS_URL) {
    console.log("[realtime] 未配置 REDIS_URL，使用单进程内存模式");
    return;
  }
  try {
    const pub = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 });
    const sub = pub.duplicate();
    io.adapter(createAdapter(pub, sub));
    console.log("[realtime] Redis 适配器已启用");
  } catch (error) {
    console.error("[realtime] Redis 连接失败，回退单进程模式", error);
  }
}

io.use(async (socket, next) => {
  const session = await authFromRequest(socket.request);
  if (!session) return next(new Error("未登录或会话已过期"));
  socket.data.user = session;
  return next();
});

io.on("connection", (socket) => {
  const user = socket.data.user as { userId: string; name: string };
  socket.join(`user:${user.userId}`);
  socket.emit("connected", { userId: user.userId, name: user.name });
});

setupRedis().finally(() => {
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`[realtime] 实时服务已启动: http://localhost:${PORT}`);
  });
});

function shutdown() {
  io.close();
  httpServer.close();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);