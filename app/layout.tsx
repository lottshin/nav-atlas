import { cache, type ReactNode } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";

import { ThemeSync } from "@/components/theme/theme-sync";
import { getSettings } from "@/lib/repository";
import { DEFAULT_SETTINGS } from "@/lib/utils";
import "@/styles/globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans"
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono"
});

function resolveMetadataBase() {
  const configuredOrigin = process.env.NEXTAUTH_URL?.trim();
  if (!configuredOrigin) {
    return undefined;
  }

  try {
    return new URL(configuredOrigin);
  } catch {
    return undefined;
  }
}

const readSettings = cache(() => getSettings().catch(() => DEFAULT_SETTINGS));

export async function generateMetadata(): Promise<Metadata> {
  const metadataBase = resolveMetadataBase();
  const settings = await readSettings();

  const title = settings.siteName?.trim() || DEFAULT_SETTINGS.siteName;
  const description = settings.heroSubtitle?.trim() || DEFAULT_SETTINGS.heroSubtitle;

  return {
    title,
    description,
    applicationName: title,
    ...(metadataBase ? { metadataBase } : {}),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        {
          url: "/icon.svg",
          type: "image/svg+xml"
        },
        {
          url: "/favicon.ico"
        }
      ],
      shortcut: ["/favicon.ico"],
      apple: [
        {
          url: "/apple-icon.png",
          sizes: "180x180",
          type: "image/png"
        }
      ]
    },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: title,
      images: [
        {
          url: "/opengraph-image.png",
          width: 1200,
          height: 630,
          alt: `${title} 默认分享图`
        }
      ]
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: ["/twitter-image.png"]
    }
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
  return (
    <html lang="zh-CN" data-default-theme={defaultTheme} suppressHydrationWarning>
      <body className={`${inter.variable} ${jetBrainsMono.variable}`}>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
