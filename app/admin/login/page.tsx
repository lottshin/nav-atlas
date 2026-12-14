import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { AdminLocaleSwitcher } from "@/components/admin/admin-locale-switcher";
import { AdminThemeToggle } from "@/components/admin/admin-theme-toggle";
import { LoginForm } from "@/components/admin/login-form";
import { CatPlane } from "@/components/directory/CatPlane";
import { getAdminLocale } from "@/lib/admin-locale-server";
import { getAdminTheme } from "@/lib/admin-theme-server";
import s from "@/components/admin/studio.module.css";
import css from "@/components/admin/login.module.css";

export default async function AdminLoginPage() {
  const session = await auth();
  if (session?.user) redirect("/admin");
  const [locale, theme] = await Promise.all([getAdminLocale(), getAdminTheme()]);
  const zh = locale === "zh";
  return (
    <main className={s.studio + " " + s.signin} lang={zh ? "zh-CN" : "en"}>
      <div className={s.login + " " + css.panel}>
        <div className={s.cover}><strong>Nav Atlas</strong><CatPlane /></div>
        <div className={s.credentials}>
          <div className={s.tools}>
            <AdminThemeToggle initialTheme={theme} locale={locale} compact />
            <AdminLocaleSwitcher locale={locale} returnTo="/admin/login" compact />
          </div>
          <h1>{zh ? "登录工作台" : "Editor sign-in"}</h1>
          <LoginForm locale={locale} />
          <Link href="/">←　{zh ? "返回导航站" : "Back to Nav Atlas"}</Link>
        </div>
      </div>
    </main>
  );
}
