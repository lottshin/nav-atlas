import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import { ThemeSync } from "@/components/theme/theme-sync";
import { brandIcons, directoryDescription, publicTitle, siteNameFor } from "@/lib/site-brand";
import { publicEnglish, publicOrigin, readSettings } from "@/lib/site-meta";
import "@/styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans"
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono"
});

export async function generateMetadata(): Promise<Metadata> {
  const metadataBase = publicOrigin();
  const { siteName, heroSubtitle } = await readSettings();
  const english = await publicEnglish();
  return {
    title: publicTitle(english),
    description: directoryDescription(heroSubtitle, english, siteName),
    applicationName: siteNameFor(siteName, english),
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION?.trim() || undefined },
    ...(metadataBase ? { metadataBase } : {}),
    manifest: "/manifest.webmanifest?v=pilot1",
    icons: {
      icon: [
        { url: brandIcons.ico, type: "image/x-icon", sizes: "16x16 24x24 32x32 48x48 64x64 96x96 128x128 256x256" },
        { url: brandIcons.png, type: "image/png", sizes: "96x96" },
        { url: brandIcons.svg, type: "image/svg+xml", sizes: "any" }
      ],
      apple: [
        {
          url: brandIcons.apple,
          sizes: "180x180",
          type: "image/png"
        }
      ]
    },
  };
}

const themeScript = `
  (function () {
    try {
      var path = window.location.pathname || "/";
      var isAdmin = path === "/admin" || path.indexOf("/admin/") === 0;
      var readCookie = function (name) {
        var match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]+)'));
        return match ? decodeURIComponent(match[1]) : null;
      };
      var saved = null;
      if (isAdmin) {
        saved = readCookie("admin_theme");
      } else {
        saved = window.localStorage.getItem("nav-theme");
      }
      var fallback = isAdmin ? "light" : document.documentElement.dataset.defaultTheme;
      var theme = saved === "dark" || saved === "light" ? saved : fallback;
      document.documentElement.dataset.theme = theme;
    } catch (error) {
      document.documentElement.dataset.theme = isAdmin ? "light" : document.documentElement.dataset.defaultTheme;
    }
  })();
`;

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const { defaultTheme } = await readSettings();
  const english = await publicEnglish();
  return (
    <html lang={english ? "en" : "zh-CN"} data-default-theme={defaultTheme} suppressHydrationWarning>
      <body className={`${inter.variable} ${jetBrainsMono.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
