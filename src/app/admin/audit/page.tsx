import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";

export const metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

const PAGE = 100;

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const entity = sp.entity?.slice(0, 40) || undefined;
  const [rows, entities, total] = await Promise.all([
    db.auditLog.findMany({ where: { entity }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    db.auditLog.findMany({ distinct: ["entity"], select: { entity: true }, orderBy: { entity: "asc" } }),
    db.auditLog.count({ where: { entity } }),
  ]);
  const actors = await db.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))] } }, select: { id: true, name: true } });
  const who = new Map(actors.map((a) => [a.id, a.name]));
  const pages = Math.ceil(total / PAGE);
  const link = (p: number) => `/admin/audit?${new URLSearchParams({ ...(entity ? { entity } : {}), page: String(p) })}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Audit <em>log</em></h1>
        <p className="text-muted">Every change made in the admin panel, newest first. Entries can’t be edited or deleted here.</p>
      </div>
      <form method="get" className="card p-4 flex flex-wrap items-end gap-3">
        <label className="block"><span className="block text-sm font-semibold mb-1">Area</span>
          <select name="entity" defaultValue={entity ?? ""} className="input">
            <option value="">Everything</option>
            {entities.map((e) => <option key={e.entity} value={e.entity}>{e.entity}</option>)}
          </select>
        </label>
        <button className="btn btn-primary">Filter</button>
      </form>
      <div className="overflow-x-auto card">
        <table className="table">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Area</th><th>Details</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatDateTime(r.createdAt)}</td>
                <td>{r.actorId ? who.get(r.actorId) ?? "Removed user" : "System"}</td>
                <td className="font-medium">{r.action.replace(/[._]/g, " ")}</td>
                <td>{r.entity}</td>
                <td className="text-xs text-muted max-w-md break-words">{r.detail ? r.detail.slice(0, 240) : ""}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="text-muted">Nothing recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="flex flex-wrap gap-2" aria-label="Pages">
          {page > 1 && <a href={link(page - 1)} className="btn btn-ghost btn-sm">← Newer</a>}
          <span className="text-sm text-muted self-center">Page {page} of {pages}</span>
          {page < pages && <a href={link(page + 1)} className="btn btn-ghost btn-sm">Older →</a>}
        </nav>
      )}
    </div>
  );
}
