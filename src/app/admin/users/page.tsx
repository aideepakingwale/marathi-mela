import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/time";
import { ActionForm } from "@/components/action-form";
import { Checkbox, SubmitButton } from "@/components/form";
import { setRoleAction } from "../user-actions";

export const metadata = { title: "Admin users" };
export const dynamic = "force-dynamic";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const me = await requireAdmin();
  const { q, role } = await searchParams;
  const query = q?.trim().slice(0, 100);
  const where = {
    ...(role === "ADMIN" ? { role: "ADMIN" } : {}),
    ...(query ? { OR: [{ email: { contains: query, mode: "insensitive" as const } }, { name: { contains: query, mode: "insensitive" as const } }] } : {}),
  };
  const [users, admins, total] = await Promise.all([
    db.user.findMany({ where, orderBy: [{ role: "asc" }, { createdAt: "desc" }], take: 100,
      select: { id: true, name: true, email: true, role: true, createdAt: true, _count: { select: { bookings: true } } } }),
    db.user.count({ where: { role: "ADMIN" } }),
    db.user.count(),
  ]);
  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl">Admin <em>users</em></h1>
        <p className="text-muted">{total} registered {total === 1 ? "person" : "people"}, {admins} with admin access. Admins can change everything in this panel, including payments and refunds, so keep the list short.</p>
      </div>
      <form method="get" className="card p-4 flex flex-wrap items-end gap-3">
        <label className="block flex-1 min-w-56"><span className="block text-sm font-semibold mb-1">Search</span>
          <input name="q" defaultValue={query ?? ""} placeholder="Name or email" className="input" />
        </label>
        <label className="flex items-center gap-2 pb-3"><input type="checkbox" name="role" value="ADMIN" defaultChecked={role === "ADMIN"} /> Admins only</label>
        <button className="btn btn-primary">Search</button>
      </form>
      <ul className="space-y-3">
        {users.map((u) => (
          <li key={u.id} className="card p-4 flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-56">
              <p className="font-semibold">{u.name} {u.role === "ADMIN" && <span className="badge bg-rani-light text-rani ml-1">Admin</span>} {u.id === me.id && <span className="badge bg-sand text-muted ml-1">You</span>}</p>
              <p className="text-sm text-muted">{u.email} · joined {formatDate(u.createdAt)} · {u._count.bookings} booking{u._count.bookings === 1 ? "" : "s"}</p>
            </div>
            {u.id !== me.id && (
              <details>
                <summary className="cursor-pointer text-sm underline">{u.role === "ADMIN" ? "Remove admin access…" : "Make admin…"}</summary>
                <ActionForm action={setRoleAction} className="mt-2 space-y-2 p-3 rounded-lg bg-cream">
                  <input type="hidden" name="id" value={u.id} />
                  <input type="hidden" name="role" value={u.role === "ADMIN" ? "CUSTOMER" : "ADMIN"} />
                  <Checkbox name="confirm" label={u.role === "ADMIN" ? `Remove ${u.name}’s admin access` : `Give ${u.name} full admin access`} />
                  <SubmitButton className={u.role === "ADMIN" ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm"}>Confirm</SubmitButton>
                </ActionForm>
              </details>
            )}
          </li>
        ))}
        {!users.length && <li className="notice">Nobody matches.</li>}
      </ul>
      <p className="text-sm text-muted">New admins must first register a normal account on the site; then make them an admin here. Every change is recorded in the audit log.</p>
    </div>
  );
}
