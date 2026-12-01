// Sets the admin account's password from ADMIN_EMAIL and ADMIN_PASSWORD in .env.
// The password is only stored as a bcrypt hash; it is never printed.
// Run: npm run admin:password
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env");
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");

  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  const user = await db.user.upsert({
    where: { email },
    update: { passwordHash, role: "ADMIN" },
    create: { email, name: "Mela Admin", role: "ADMIN", passwordHash },
  });
  await db.auditLog.create({ data: { actorId: null, action: existing ? "admin.password_reset" : "admin.created", entity: "User", entityId: user.id, detail: "set from .env with npm run admin:password" } });
  console.log(existing ? `Password updated for admin ${email}.` : `Admin account created for ${email}.`);
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => db.$disconnect());
