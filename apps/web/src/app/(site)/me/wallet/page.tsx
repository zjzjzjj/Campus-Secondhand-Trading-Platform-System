import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getWallet, getUnsettledTotals } from "@/lib/wallet";
import { WalletRecharge } from "@/components/me/wallet-recharge";

export const metadata: Metadata = { title: "我的钱包" };
export const dynamic = "force-dynamic";

export default async function WalletPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const user = await requireUser("/me/wallet");
  const { order } = await searchParams;
  const orderId = typeof order === "string" && /^[0-9a-f-]{36}$/i.test(order) ? order : undefined;
  const [wallet, unsettled] = await Promise.all([getWallet(user.id, orderId), getUnsettledTotals(user.id)]);

  return (
    <WalletRecharge
      key={orderId ?? "all"} orderId={orderId} unsettled={unsettled}
      initialBalanceCents={wallet.balanceCents}
      initialTransactions={wallet.transactions.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}