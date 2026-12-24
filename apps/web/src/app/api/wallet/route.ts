import { handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getWallet } from "@/lib/wallet";

export async function GET() {
  try {
    const user = requireApiUser(await getCurrentUser());
    return ok(await getWallet(user.id));
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";