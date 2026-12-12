"use client";
import { useSession } from "./session";

/** Shrink a phone photo to at most 1200px WebP before uploading (5 MB camera shot → ~150 KB). */
async function shrink(file: File, max = 1200): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error("That file isn't a photo we can read. Try a JPG or PNG.");
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.82));
  if (out && out.type === "image/webp") return out;
  return (await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85)))!; // Safari without WebP encode
}

export async function uploadFoodPhoto(file: File): Promise<string> {
  const small = await shrink(file);
  const form = new FormData();
  form.append("file", small, small.type === "image/webp" ? "photo.webp" : "photo.jpg");
  const token = useSession.getState().sessions.vendor?.token;
  const res = await fetch("/api/upload", { method: "POST", body: form, headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Upload failed. Try again.");
  return data.url;
}
