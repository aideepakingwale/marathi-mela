import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "./db";
import { LIMITS, SAFE_FILE_NAME, formatBytes, sniffMedia } from "./media-types";

/** Folder for uploaded photos and videos. On a server, point this at a persistent disk. */
export function uploadDir() {
  return path.resolve(process.env.UPLOAD_DIR ?? "uploads");
}

export function filePath(fileName: string) {
  if (!SAFE_FILE_NAME.test(fileName)) throw new Error("Bad media file name");
  return path.join(uploadDir(), fileName);
}

export type Owner = { menuItemId: string } | { festivalId: string } | { heroSlideId: string } | { slot: string };

export type SaveResult = { ok: true; id: string } | { ok: false; name: string; error: string };

/** Checks and stores one uploaded file, then records it. The first photo of an owner becomes its cover. */
export async function saveUpload(file: File, owner: Owner): Promise<SaveResult> {
  const name = file.name.slice(0, 80) || "file";
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffMedia(bytes.subarray(0, 32));
  if (!type) {
    return { ok: false, name, error: /\.(heic|heif)$/i.test(name) ? "HEIC photos aren't supported by browsers. On iPhone choose Most Compatible, or export as JPEG." : "Only JPEG, PNG or WebP photos and MP4, MOV or WebM videos" };
  }
  if (bytes.length > LIMITS[type.kind]) return { ok: false, name, error: `Too large (${formatBytes(bytes.length)}). The limit is ${formatBytes(LIMITS[type.kind])}.` };

  const where = "menuItemId" in owner ? { menuItemId: owner.menuItemId } : "festivalId" in owner ? { festivalId: owner.festivalId }
    : "heroSlideId" in owner ? { heroSlideId: owner.heroSlideId } : { slot: owner.slot };
  const existing = await db.mediaAsset.findMany({ where, select: { kind: true, isCover: true, sortOrder: true } });
  if (existing.length >= LIMITS.perOwner) return { ok: false, name, error: `There are already ${LIMITS.perOwner} files here. Delete some first.` };

  const fileName = `${randomBytes(16).toString("hex")}.${type.ext}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(filePath(fileName), bytes, { flag: "wx" });
  const hasCover = existing.some((m) => m.isCover);
  const asset = await db.mediaAsset.create({
    data: {
      ...where,
      kind: type.kind,
      fileName,
      mimeType: type.mime,
      sizeBytes: bytes.length,
      alt: type.kind === "IMAGE" ? name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 120) : null,
      isCover: type.kind === "IMAGE" && !hasCover,
      sortOrder: existing.reduce((m, x) => Math.max(m, x.sortOrder + 1), 0),
    },
  });
  return { ok: true, id: asset.id };
}

export async function deleteMediaFile(fileName: string) {
  await rm(filePath(fileName), { force: true });
}
