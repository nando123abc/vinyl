import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Every /admin page is signed-in only. (Middleware redirects first with the exact ?next=.)
export default async function AdminLayout({ children }) {
  await requireUser("/admin/manage");
  return children;
}
