import { AppError, handleRouteError, ok, requireApiUser } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { saveListingImage } from "@/lib/storage";

const MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export async function POST(request: Request) {
  try {
    const user = requireApiUser(await getCurrentUser());
    if (user.status === "banned") throw new AppError("账号已被限制", 403);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new AppError("请选择要上传的图片", 400);
    if (!ALLOWED_TYPES.includes(file.type)) throw new AppError("仅支持 JPG、PNG、WebP 图片", 422);
    if (file.size > MAX_BYTES) throw new AppError("图片不能超过 6MB", 413);
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await saveListingImage(buffer, file.name || "image.webp");
    return ok({ url }, { status: 201 });
  } catch (error) {
    return handleRouteError(error);
  }
}