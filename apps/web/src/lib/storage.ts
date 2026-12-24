import "server-only";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { Client as MinioClient } from "minio";
import { AppError } from "./api";

const ROOT_DIR = path.resolve(process.cwd(), "../..");

function localUploadRoot() {
  const configured = process.env.LOCAL_UPLOAD_DIR ?? ".data/uploads";
  return path.isAbsolute(configured) ? configured : path.resolve(ROOT_DIR, configured);
}

function minioClient() {
  const endPoint = process.env.S3_ENDPOINT ?? "127.0.0.1";
  const port = Number(process.env.S3_PORT ?? 9000);
  const useSSL = process.env.S3_USE_SSL === "true";
  return new MinioClient({
    endPoint,
    port,
    useSSL,
    accessKey: process.env.S3_ACCESS_KEY ?? "minioadmin",
    secretKey: process.env.S3_SECRET_KEY ?? "minioadmin",
  });
}

const BUCKET = process.env.S3_BUCKET ?? "campus-market";

export async function saveListingImage(buffer: Buffer, _originalName: string) {
  let processed: Buffer;
  try {
    processed = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    throw new AppError("图片解析失败，请上传 JPG、PNG 或 WebP 图片", 422);
  }
  const now = new Date();
  const key = `listings/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${randomUUID()}.webp`;
  const driver = process.env.STORAGE_DRIVER ?? "local";

  if (driver === "s3") {
    const client = minioClient();
    const exists = await client.bucketExists(BUCKET).catch(() => false);
    if (!exists) await client.makeBucket(BUCKET);
    await client.putObject(BUCKET, key, processed, processed.length, {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  } else {
    const target = path.resolve(localUploadRoot(), key);
    const base = localUploadRoot();
    if (!target.startsWith(base)) throw new AppError("非法文件路径", 400);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, processed);
  }
  return `/api/files/${key}`;
}

export async function readStoredFile(key: string): Promise<{ buffer: Buffer; contentType: string }> {
  if (!/^listings\/\d{4}\/\d{2}\/[a-f0-9-]+\.webp$/i.test(key)) {
    throw new AppError("文件不存在", 404);
  }
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver === "s3") {
    const client = minioClient();
    try {
      const stream = await client.getObject(BUCKET, key);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) chunks.push(Buffer.from(chunk));
      return { buffer: Buffer.concat(chunks), contentType: "image/webp" };
    } catch {
      throw new AppError("文件不存在", 404);
    }
  }
  const base = localUploadRoot();
  const target = path.resolve(base, key);
  if (!target.startsWith(base)) throw new AppError("文件不存在", 404);
  try {
    const buffer = await fs.readFile(target);
    return { buffer, contentType: "image/webp" };
  } catch {
    throw new AppError("文件不存在", 404);
  }
}