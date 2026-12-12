import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";

/**
 * Kitchen food photo upload.
 * The browser shrinks the photo first (≈150 KB WebP), then posts it here with the
 * kitchen's login token. We check the token with the Oya API, then store the file
 * in Vercel Blob (served from a CDN; on Vercel it signs in via BLOB_STORE_ID). Without a Blob store (local dev) the file is
 * saved into /public/uploads instead.
 */
// Store: public Vercel Blob store "oya-blob", connected to this project.
export const runtime = "nodejs";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
const MAX = 4 * 1024 * 1024;

export async function POST(req: Request) {
  const auth = req.headers.get("authorization") ?? "";
  const me = await fetch(`${API}/api/v1/vendor/me`, { headers: { authorization: auth } }).catch(() => null);
  if (!me?.ok) return Response.json({ error: "Log in to your kitchen to upload photos." }, { status: 401 });
  const { vendor } = (await me.json()) as { vendor: { id: string } };

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No photo received." }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return Response.json({ error: "Use a JPG, PNG or WebP photo." }, { status: 415 });
  if (file.size > MAX) return Response.json({ error: "That photo is too large (max 4 MB)." }, { status: 413 });

  const name = `menu/${vendor.id}/${randomUUID()}.${ext}`;

  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    const blob = await put(name, file, { access: "public", contentType: file.type, cacheControlMaxAge: 31536000 });
    return Response.json({ url: blob.url });
  }
  if (process.env.NODE_ENV !== "production") {
    const { mkdir, writeFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const dest = path.join(process.cwd(), "public", "uploads", name);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, Buffer.from(await file.arrayBuffer()));
    return Response.json({ url: `${new URL(req.url).origin}/uploads/${name}` });
  }
  return Response.json({ error: "Photo storage isn't set up yet." }, { status: 503 });
}
