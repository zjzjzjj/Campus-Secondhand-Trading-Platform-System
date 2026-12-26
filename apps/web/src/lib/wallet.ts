import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { balanceTransactions, getDb, meetupOrders, users } from "@campus/db";
import { AppError } from "./api";
import { BALANCE_OPEN, yuanToCents } from "@campus/shared";

export type WalletTransactionDTO = {
  id: string;
  orderId?: string | null;
  type: "recharge" | "gift" | "payment" | "refund" | "adjust" | "income" | "withdraw";
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  createdAt: Date;
};

export async function getBalanceCents(userId: string) {
  const rows = await getDb()
    .select({ balanceCents: users.balanceCents })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!rows[0]) throw new AppError("用户不存在", 404);
  return rows[0].balanceCents;
}

export async function getWallet(userId: string, orderId?: string) {
  const db = getDb();
  const [userRows, txRows] = await Promise.all([
    db.select({ balanceCents: users.balanceCents }).from(users).where(eq(users.id, userId)).limit(1),
    db
      .select({
        id: balanceTransactions.id,
        // 新版订单流水以“ · 订单 UUID”结尾，旧版无法可靠对应，不猜测。
        orderId: sql<string | null>`case when ${balanceTransactions.type} in ('payment','refund','income')
          and left(right(${balanceTransactions.description},39),3) = ' · '
          then right(${balanceTransactions.description},36) end`,
        type: balanceTransactions.type,
        amountCents: balanceTransactions.amountCents,
        balanceAfterCents: balanceTransactions.balanceAfterCents,
        description: balanceTransactions.description,
        createdAt: balanceTransactions.createdAt,
      })
      .from(balanceTransactions)
      .where(and(
        eq(balanceTransactions.userId, userId),
        orderId ? sql`right(${balanceTransactions.description},39) = ${" · " + orderId}` : undefined,
      ))
      .orderBy(desc(balanceTransactions.createdAt))
      .limit(30),
  ]);
  if (!userRows[0]) throw new AppError("用户不存在", 404);
  return { balanceCents: userRows[0].balanceCents, transactions: txRows as WalletTransactionDTO[] };
}

export async function getUnsettledTotals(userId: string) {
  const [row] = await getDb().select({
    buying: sql<number>`coalesce(sum(if(${meetupOrders.buyerId} = ${userId}, ${meetupOrders.paidCents}, 0)), 0)`.mapWith(Number),
    selling: sql<number>`coalesce(sum(if(${meetupOrders.sellerId} = ${userId}, ${meetupOrders.paidCents}, 0)), 0)`.mapWith(Number),
  }).from(meetupOrders).where(and(
    eq(meetupOrders.paymentMode, "balance"),
    inArray(meetupOrders.status, BALANCE_OPEN.filter(s => s !== "paid")),
    or(eq(meetupOrders.sellerId, userId), eq(meetupOrders.buyerId, userId)),
  ));
  return row;
}

export async function rechargeWallet(userId: string, amountYuan: number) {
  const amountCents = yuanToCents(amountYuan);
  if (!Number.isInteger(amountCents) || amountCents < 100 || amountCents > 500000) {
    throw new AppError("充值金额需在 1 元到 5000 元之间", 422);
  }
  return getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ balanceCents: users.balanceCents })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .for("update");
    if (!rows[0]) throw new AppError("用户不存在", 404);
    const balanceAfterCents = rows[0].balanceCents + amountCents;
    await tx.update(users).set({ balanceCents: balanceAfterCents }).where(eq(users.id, userId));
    const record = {
      id: randomUUID(),
      userId,
      type: "recharge" as const,
      amountCents,
      balanceAfterCents,
      description: "演示充值",
      createdAt: new Date(),
    };
    await tx.insert(balanceTransactions).values(record);
    return {
      balanceCents: balanceAfterCents,
      transaction: {
        id: record.id,
        type: record.type,
        amountCents: record.amountCents,
        balanceAfterCents: record.balanceAfterCents,
        description: record.description,
        createdAt: record.createdAt,
      } satisfies WalletTransactionDTO,
    };
  });
}

export async function withdrawWallet(userId: string, amountYuan: number) {
  const amountCents = yuanToCents(amountYuan);
  if (!Number.isInteger(amountCents) || amountCents < 100 || amountCents > 500000) {
    throw new AppError("提现金额需在 1 元到 5000 元之间", 422);
  }
  return getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ balanceCents: users.balanceCents })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .for("update");
    if (!rows[0]) throw new AppError("用户不存在", 404);
    if (rows[0].balanceCents < amountCents) {
      throw new AppError("可用余额不足，无法提现", 422);
    }
    const balanceAfterCents = rows[0].balanceCents - amountCents;
    await tx.update(users).set({ balanceCents: balanceAfterCents }).where(eq(users.id, userId));
    const record = {
      id: randomUUID(),
      userId,
      type: "withdraw" as const,
      amountCents: -amountCents,
      balanceAfterCents,
      description: "演示提现",
      createdAt: new Date(),
    };
    await tx.insert(balanceTransactions).values(record);
    return {
      balanceCents: balanceAfterCents,
      transaction: {
        id: record.id,
        type: record.type,
        amountCents: record.amountCents,
        balanceAfterCents: record.balanceAfterCents,
        description: record.description,
        createdAt: record.createdAt,
      } satisfies WalletTransactionDTO,
    };
  });
}