import { cookies } from "next/headers";
import AdminShell from "@/components/admin/AdminShell";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-auth";

export const metadata = { title: "Admin — GoGo Pizza" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const role = await verifyAdminToken((await cookies()).get(ADMIN_COOKIE)?.value);
  return <AdminShell role={role}>{children}</AdminShell>;
}
