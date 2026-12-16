import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { getCloudinaryConfig } from "@/lib/cloudinary";
import { detectImageMimeFromMagicBytes } from "@/lib/security";
import { RedisKeys, cacheDelete } from "@/lib/redis";
import { logEvent } from "@/lib/observability/logger";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_MEDIA_BYTES = 2 * 1024 * 1024;

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  const cfg = getCloudinaryConfig();
  return NextResponse.json({
    cloudinaryReady: cfg.isConfigured,
  });
}

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    rateLimitScope: "media_upload",
    maxBodyBytes: MAX_MEDIA_BYTES + 64 * 1024,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const cfg = getCloudinaryConfig();
    if (!cfg.isConfigured) {
      logEvent("warn", "media.cloudinary_unconfigured", { requestId: ctx.requestId });
      return NextResponse.json(
        { error: "Media upload service is temporarily unavailable." },
        { status: 503 }
      );
    }

    const form = await request.formData();
    const kind = form.get("kind");
    const file = form.get("file");

    if (kind !== "avatar" && kind !== "banner") {
      return NextResponse.json({ error: "Invalid media kind." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required." }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
      return NextResponse.json(
        { error: "Image must be 2 MB or smaller." },
        { status: 400 }
      );
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or GIF images are supported." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const sniffedMime = detectImageMimeFromMagicBytes(buffer);
    if (!sniffedMime || !ALLOWED_TYPES.has(sniffedMime)) {
      return NextResponse.json(
        { error: "File contents do not match a valid JPG, PNG, WebP, or GIF image." },
        { status: 400 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = kind === "avatar" ? "kamish/avatars" : "kamish/banners";
    // Deterministic per-user slot overwrites previous upload to prevent orphaned cloud storage accumulation
    const publicId = `${kind}-${ctx.user.id}`;

    const signaturePayload = `folder=${folder}&overwrite=true&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(signaturePayload)
      .digest("hex");

    const uploadBody = new FormData();
    uploadBody.append("file", new Blob([buffer], { type: sniffedMime }), `${publicId}.bin`);
    uploadBody.append("api_key", cfg.apiKey);
    uploadBody.append("timestamp", String(timestamp));
    uploadBody.append("folder", folder);
    uploadBody.append("public_id", publicId);
    uploadBody.append("overwrite", "true");
    uploadBody.append("signature", signature);

    const cloudRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
      {
        method: "POST",
        body: uploadBody,
        signal: AbortSignal.timeout(30_000),
      }
    );

    const cloudJson = (await cloudRes.json()) as {
      secure_url?: string;
      error?: { message?: string };
    };

    if (!cloudRes.ok || !cloudJson.secure_url) {
      logEvent("error", "media.cloudinary_upload_failed", {
        requestId: ctx.requestId,
        status: cloudRes.status,
      });
      throw new Error("Image upload provider rejected the file.");
    }

    await db
      .update(schema.profiles)
      .set(
        kind === "avatar"
          ? { avatarUrl: cloudJson.secure_url, updatedAt: new Date() }
          : { bannerUrl: cloudJson.secure_url, updatedAt: new Date() }
      )
      .where(eq(schema.profiles.id, ctx.user.id));

    await cacheDelete(RedisKeys.userProfile(ctx.user.id), RedisKeys.userHome(ctx.user.id));

    return NextResponse.json({
      kind,
      url: cloudJson.secure_url,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to upload media.", ctx.requestId);
  }
}

export async function DELETE(request: Request) {
  const ctx = await requireApiContext({ request, rateLimitScope: "media_upload" });
  if (!ctx.ok) return ctx.response;

  try {
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get("kind");
    if (kind !== "avatar" && kind !== "banner") {
      return NextResponse.json({ error: "Invalid media kind." }, { status: 400 });
    }

    await db
      .update(schema.profiles)
      .set(
        kind === "avatar"
          ? { avatarUrl: null, updatedAt: new Date() }
          : { bannerUrl: null, updatedAt: new Date() }
      )
      .where(eq(schema.profiles.id, ctx.user.id));

    await cacheDelete(RedisKeys.userProfile(ctx.user.id), RedisKeys.userHome(ctx.user.id));

    return NextResponse.json({ kind, removed: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to remove profile media.", ctx.requestId);
  }
}
