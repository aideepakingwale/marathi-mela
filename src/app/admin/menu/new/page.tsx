import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { MenuItemForm } from "../menu-item-form";

export const metadata = { title: "New dish" };

export default async function NewMenuItemPage() {
  await requireAdmin();
  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/menu" className="text-sm underline text-muted">← Menu items</Link>
      <h1 className="text-3xl">New dish</h1>
      <MenuItemForm />
    </div>
  );
}
