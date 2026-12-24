import { AppError } from "@/lib/api";
import { readStoredFile } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  try {
    const { key } = await params;
    const file = await readStoredFile(key.join("/"));
    return new Response(new Uint8Array(file.buffer), {
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    const status = error instanceof AppError ? error.status : 404;
    return new Response("Not found", { status });
  }
}