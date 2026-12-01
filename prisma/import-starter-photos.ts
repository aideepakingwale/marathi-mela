// Downloads the freely licensed starter photos listed in starter-photos.json (Wikimedia Commons)
// and attaches them to site photo slots and dishes, with author and licence credits.
// Run: npx tsx prisma/import-starter-photos.ts      Safe to re-run: photos already imported are skipped.
// Replace them with your own photos of your own food as soon as you can.
import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { LIMITS, isSiteSlot, sniffMedia } from "../src/lib/media-types";

type Entry = { target: string; title: string; alt: string; author: string; license: string; page: string; url: string };
const db = new PrismaClient();
const dir = path.resolve(process.env.UPLOAD_DIR ?? "uploads");

async function main() {
  const list: Entry[] = JSON.parse(await readFile(path.join(__dirname, "starter-photos.json"), "utf8"));
  await mkdir(dir, { recursive: true });
  for (const e of list) {
    const credit = `Photo: ${e.author}, ${e.license}, via Wikimedia Commons`.slice(0, 200);
    const owner = isSiteSlot(e.target)
      ? { slot: e.target }
      : await db.menuItem.findUnique({ where: { name: e.target }, select: { id: true } }).then((m) => (m ? { menuItemId: m.id } : null));
    if (!owner) { console.log(`skip  ${e.target}: no dish with that name`); continue; }
    if (await db.mediaAsset.count({ where: { ...owner, credit } })) { console.log(`have  ${e.target}`); continue; }

    const res = await fetch(e.url, { headers: { "User-Agent": "MarathiMelaSetup/1.0 (starter photo import)" } });
    if (!res.ok) { console.log(`fail  ${e.target}: HTTP ${res.status}`); continue; }
    const bytes = new Uint8Array(await res.arrayBuffer());
    const type = sniffMedia(bytes.subarray(0, 32));
    if (!type || type.kind !== "IMAGE" || bytes.length > LIMITS.IMAGE) { console.log(`fail  ${e.target}: not an acceptable image`); continue; }

    const fileName = `${randomBytes(16).toString("hex")}.${type.ext}`;
    await writeFile(path.join(dir, fileName), bytes, { flag: "wx" });
    const hasCover = (await db.mediaAsset.count({ where: { ...owner, isCover: true } })) > 0;
    await db.mediaAsset.create({
      data: { ...owner, kind: "IMAGE", fileName, mimeType: type.mime, sizeBytes: bytes.length, alt: e.alt, credit, isCover: !hasCover, sortOrder: 99 },
    });
    console.log(`saved ${e.target} (${Math.round(bytes.length / 1024)} KB)`);
  }
}

main().finally(() => db.$disconnect());
