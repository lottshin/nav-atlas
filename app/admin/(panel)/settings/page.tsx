import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { DescriptionSettingsPanel } from "@/components/admin/description-settings";
import { SettingsWorkspace } from "@/components/admin/settings-workspace";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getDescriptionModel } from "@/lib/description-model";
import { getSettings } from "@/lib/repository";
import { publicOrigin } from "@/lib/site-meta";

export default async function AdminSettingsPage() {
  if (!(await auth())?.user) redirect("/admin/login");
  const [locale, settings, model] = await Promise.all([getAdminLocale(), getSettings(), getDescriptionModel()]);
  return (
    <SettingsWorkspace settings={settings} origin={publicOrigin()?.origin ?? "/"} locale={locale}>
      <DescriptionSettingsPanel locale={locale} initial={model} />
    </SettingsWorkspace>
  );
}
