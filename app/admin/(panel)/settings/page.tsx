import { SettingsWorkspace } from "@/components/admin/settings-workspace";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getSettings } from "@/lib/repository";
import { publicOrigin } from "@/lib/site-meta";

export default async function AdminSettingsPage() {
  const [locale, settings] = await Promise.all([getAdminLocale(), getSettings()]);
  return <SettingsWorkspace settings={settings} origin={publicOrigin()?.origin ?? "/"} locale={locale} />;
}
