// Imports your own photos from a manifest file into dishes and site photo places.
// Usage: npx tsx prisma/import-photos.ts path/to/manifest.json [--replace-stock]
//
// Manifest: [{ "target": "Misal pav" | "HERO" | "PORTFOLIO" | ... | "SLIDE:<slide title>", "file": "C:/path/photo.jpg",
//              "alt": "what the photo shows", "caption": "optional", "cover": true }]
// --replace-stock removes the Wikimedia Commons starter photos from every dish and from each site place
// that receives one of your photos, so guests only see food you actually cook.
// Files are checked by their bytes; re-running skips photos already imported (same target and caption).
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { LIMITS, isSiteSlot, sniffMedia } from "../src/lib/media-types";

type Entry = { target: string; file: string; alt: string; caption?: string; cover?: boolean };
const db = new PrismaClient();
const dir = path.resolve(process.env.UPLOAD_DIR ?? "uploads");
const STOCK = { credit: { contains: "Wikimedia Commons" } };

async function main() {
  const [manifestPath, flag] = process.argv.slice(2);
  if (!manifestPath) throw new Error("Give the manifest path");
  const list: Entry[] = JSON.parse(await readFile(manifestPath, "utf8"));
  await mkdir(dir, { recursive: true });

  if (flag === "--replace-stock") {
    const slots = [...new Set(list.map((e) => e.target).filter(isSiteSlot))];
    const stock = await db.mediaAsset.findMany({ where: { ...STOCK, OR: [{ menuItemId: { not: null } }, { slot: { in: slots } }] } });
    for (const m of stock) await rm(path.join(dir, m.fileName), { force: true });
    await db.mediaAsset.deleteMany({ where: { id: { in: stock.map((m) => m.id) } } });
    console.log(`removed ${stock.length} stock photos`);
  }

  for (const e of list) {
    const owner = isSiteSlot(e.target)
      ? { slot: e.target }
      : e.target.startsWith("SLIDE:")
        ? await db.heroSlide.findFirst({ where: { title: e.target.slice(6) }, select: { id: true } }).then((x) => (x ? { heroSlideId: x.id } : null))
        : await db.menuItem.findUnique({ where: { name: e.target }, select: { id: true } }).then((m) => (m ? { menuItemId: m.id } : null));
    if (!owner) { console.log(`skip  ${e.target}: no dish with that name`); continue; }
    if (await db.mediaAsset.count({ where: { ...owner, caption: e.caption ?? null, alt: e.alt } })) { console.log(`have  ${e.target}: ${e.caption}`); continue; }

    const bytes = new Uint8Array(await readFile(e.file));
    const type = sniffMedia(bytes.subarray(0, 32));
    if (!type || bytes.length > LIMITS[type.kind]) { console.log(`fail  ${e.target}: ${e.file} is not an accepted photo or video`); continue; }

    const fileName = `${randomBytes(16).toString("hex")}.${type.ext}`;
    await writeFile(path.join(dir, fileName), bytes, { flag: "wx" });
    const count = await db.mediaAsset.count({ where: owner });
    if (e.cover && type.kind === "IMAGE") await db.mediaAsset.updateMany({ where: owner, data: { isCover: false } });
    const hasCover = (await db.mediaAsset.count({ where: { ...owner, isCover: true } })) > 0;
    await db.mediaAsset.create({
      data: {
        ...owner, kind: type.kind, fileName, mimeType: type.mime, sizeBytes: bytes.length,
        alt: e.alt, caption: e.caption ?? null, isCover: type.kind === "IMAGE" && (!!e.cover || !hasCover), sortOrder: count,
      },
    });
    console.log(`saved ${e.target}: ${e.caption ?? path.basename(e.file)}`);
  }
}

main().finally(() => db.$disconnect());
