// Copies every row from the old SQLite database into an empty Postgres database.
// Use it once, to bring local data (menu, festivals, content, photos' records, bookings) across:
//
//   npm run db:copy-sqlite                       reads SQLITE_PATH (default prisma/dev.db) into DATABASE_URL
//   npm run db:copy-sqlite -- path/to/other.db
//
// Postgres must already have the tables (`npm run db:migrate` or `npm run db:deploy`) and no rows,
// so nothing is ever overwritten. Photo and video files live in the uploads folder: copy that separately.
import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { Prisma, PrismaClient } from "@prisma/client";

const sqlitePath = process.argv[2] || process.env.SQLITE_PATH || "prisma/dev.db";
if (!existsSync(sqlitePath)) {
  console.error(`No SQLite database at ${sqlitePath}`);
  process.exit(1);
}
if (!process.env.DATABASE_URL?.startsWith("postgres")) {
  console.error("DATABASE_URL must point at Postgres");
  process.exit(1);
}

type Model = (typeof Prisma.dmmf.datamodel.models)[number];
const models = Prisma.dmmf.datamodel.models;

/** Parents before children, so foreign keys are satisfied as rows go in. */
function insertOrder(list: readonly Model[]): Model[] {
  const byName = new Map(list.map((m) => [m.name, m]));
  const done = new Set<string>();
  const out: Model[] = [];
  const visit = (m: Model, path: Set<string>) => {
    if (done.has(m.name) || path.has(m.name)) return;
    path.add(m.name);
    for (const f of m.fields) {
      if (f.kind === "object" && f.relationFromFields?.length && f.type !== m.name) visit(byName.get(f.type)!, path);
    }
    done.add(m.name);
    out.push(m);
  };
  for (const m of list) visit(m, new Set());
  return out;
}

function convert(m: Model, row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const f of m.fields) {
    if (f.kind !== "scalar" && f.kind !== "enum") continue;
    const v = row[f.name];
    if (v === null || v === undefined) {
      out[f.name] = null;
      continue;
    }
    if (f.type === "DateTime") out[f.name] = new Date(typeof v === "string" && /^\d+$/.test(v) ? Number(v) : (v as string | number));
    else if (f.type === "Boolean") out[f.name] = v === 1 || v === "1" || v === true;
    else if (f.type === "Int") out[f.name] = Number(v);
    else if (f.type === "Float") out[f.name] = Number(v);
    else out[f.name] = v;
  }
  return out;
}

const delegate = (db: PrismaClient, name: string) =>
  (db as unknown as Record<string, { count(): Promise<number>; createMany(a: { data: object[] }): Promise<{ count: number }> }>)[name[0].toLowerCase() + name.slice(1)];

async function main() {
  const src = new DatabaseSync(sqlitePath, { readOnly: true });
  const db = new PrismaClient();
  const tables = new Set((src.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name));

  for (const m of models) {
    const n = await delegate(db, m.name).count();
    if (n > 0) throw new Error(`Postgres already has ${n} ${m.name} row(s). This script only fills an empty database.`);
  }

  let total = 0;
  await db.$transaction(
    async (tx) => {
      for (const m of insertOrder(models)) {
        if (!tables.has(m.name)) {
          console.log(`${m.name.padEnd(18)} not in SQLite, skipped`);
          continue;
        }
        const rows = (src.prepare(`SELECT * FROM "${m.name}"`).all() as Record<string, unknown>[]).map((r) => convert(m, r));
        for (let i = 0; i < rows.length; i += 500) await delegate(tx as PrismaClient, m.name).createMany({ data: rows.slice(i, i + 500) });
        console.log(`${m.name.padEnd(18)} ${rows.length}`);
        total += rows.length;
      }
    },
    { timeout: 300_000, maxWait: 30_000 },
  );
  console.log(`Copied ${total} rows from ${sqlitePath}.`);
  await db.$disconnect();
  src.close();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
