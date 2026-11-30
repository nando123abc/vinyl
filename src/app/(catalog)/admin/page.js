import { redirect } from "next/navigation";

// /admin now opens the redesigned Manage screen. The original form lives at /admin/classic.
export default function AdminIndex() {
  redirect("/admin/manage");
}
