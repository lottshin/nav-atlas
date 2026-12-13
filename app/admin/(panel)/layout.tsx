import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminTheme } from "@/lib/admin-theme-server";
import { getStorageMode } from "@/lib/env";
import { getSettings } from "@/lib/repository";

export default async function AdminPanelLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = await auth();

  if (!session?.user) {
    redirect("/admin/login");
  }

  const locale = await getAdminLocale();
  const theme = await getAdminTheme();
  const settings = await getSettings();

  return (
    <main className="admin-shell">
      <AdminShell
        branding={settings.adminBranding}
        locale={locale}
        theme={theme}
        storageMode={getStorageMode()}
      >
        {children}
      </AdminShell>
    </main>
  );
}
