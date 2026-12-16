import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { requireApiContext, serverErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { getCloudinaryConfig } from "@/lib/cloudinary";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  const cfg = getCloudinaryConfig();
  return NextResponse.json({
    cloudinaryReady: cfg.isConfigured,
    missingKeys: [
      !cfg.cloudName && "CLOUDINARY_CLOUD_NAME",
      !cfg.apiKey && "CLOUDINARY_API_KEY",
      !cfg.apiSecret && "CLOUDINARY_API_SECRET",
    ].filter(Boolean),
  });
}

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const cfg = getCloudinaryConfig();
    if (!cfg.isConfigured) {
      const missing = [
        !cfg.cloudName && "CLOUDINARY_CLOUD_NAME",
        !cfg.apiKey && "CLOUDINARY_API_KEY",
        !cfg.apiSecret && "CLOUDINARY_API_SECRET",
      ].filter(Boolean);
      return NextResponse.json(
        {
          error: `Cloudinary upload requires ${missing.join(" and ")} in .env.local (API secret is already stored).`,
        },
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
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or GIF images are supported." },
        { status: 400 }
      );
    }

    const maxBytes = kind === "avatar" ? 5 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File exceeds ${kind === "avatar" ? "5MB" : "8MB"} limit.` },
        { status: 400 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = kind === "avatar" ? "kamish/avatars" : "kamish/banners";
    const publicId = `${kind}-${ctx.user.id}-${timestamp}`;

    const signaturePayload = `folder=${folder}&overwrite=true&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(signaturePayload)
      .digest("hex");

    const uploadBody = new FormData();
    uploadBody.append("file", file);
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
      throw new Error(cloudJson.error?.message || "Cloudinary upload failed.");
    }

    await db
      .update(schema.profiles)
      .set(
        kind === "avatar"
          ? { avatarUrl: cloudJson.secure_url, updatedAt: new Date() }
          : { bannerUrl: cloudJson.secure_url, updatedAt: new Date() }
      )
      .where(eq(schema.profiles.id, ctx.user.id));

    return NextResponse.json({
      kind,
      url: cloudJson.secure_url,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to upload media.");
  }
}

export async function DELETE(request: Request) {
  const ctx = await requireApiContext();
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

    return NextResponse.json({ kind, removed: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to remove profile media.");
  }
}
