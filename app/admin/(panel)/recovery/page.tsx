import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { recoveryIndex } from "@/lib/recovery";
import { RecoveryWorkspace } from "@/components/admin/recovery-workspace";

export default async function RecoveryPage() {
  if (!(await auth())?.user) redirect("/admin/login");
  const [data, locale] = await Promise.all([recoveryIndex(), getAdminLocale()]);
  return <RecoveryWorkspace locale={locale} data={data} />;
}
