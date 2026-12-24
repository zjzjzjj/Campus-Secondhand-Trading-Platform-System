import { AppError, handleRouteError, ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getCommunityUserProfile } from "@/lib/community";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const viewer = await getCurrentUser();
    const profile = await getCommunityUserProfile(id, viewer?.id);
    if (!profile) throw new AppError("用户不存在", 404);
    return ok(profile);
  } catch (error) {
    return handleRouteError(error);
  }
}

export const dynamic = "force-dynamic";