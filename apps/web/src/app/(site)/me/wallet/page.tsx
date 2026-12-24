import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getWallet } from "@/lib/wallet";
import { WalletRecharge } from "@/components/me/wallet-recharge";

export const metadata: Metadata = { title: "我的钱包" };
export const dynamic = "force-dynamic";

export default async function WalletPage() {
  const user = await requireUser("/me/wallet");
  const wallet = await getWallet(user.id);

  return (
    <WalletRecharge
      initialBalanceCents={wallet.balanceCents}
      initialTransactions={wallet.transactions.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
      }))}
    />
  );
}