import "server-only";

import { getPreferredFaviconSource } from "@/lib/favicon-preferences";
import { prisma } from "@/lib/prisma";
import { getStorageMode } from "@/lib/env";
import { buildFaviconSources, isRemoteFaviconSource, preferredFaviconSources } from "@/lib/favicon-sources";
import { fileSnapshot } from "@/lib/search";

export async function listKnownFaviconSourcesForLink(linkId: string) {
  if (!linkId) return [];
  if (getStorageMode() === "file") {
    const { catalog } = await fileSnapshot();
    const site = catalog.find(row => row.id === linkId);
    if (!site) return [];
    return preferredFaviconSources({
      ...site, faviconUrl: site.metadata?.faviconUrl ?? site.faviconUrl
    }, site.preferredFaviconSource);
  }
  const link = await prisma.link.findUnique({
    where: { id: linkId },
    select: {
      url: true, icon: true, iconUrl: true, faviconUrl: true,
      metadata: { select: { faviconUrl: true } }
    }
  });
  if (!link) return [];
  return preferredFaviconSources({
    ...link, faviconUrl: link.metadata?.faviconUrl ?? link.faviconUrl
  }, await getPreferredFaviconSource(linkId));
}

export async function listKnownRemoteFaviconSources() {
  if (getStorageMode() === "database") {
    const links = await prisma.link.findMany({
      select: {
        url: true,
        icon: true,
        iconUrl: true,
        faviconUrl: true,
        metadata: {
          select: {
            faviconUrl: true
          }
        }
      }
    });

    return new Set(
      links.flatMap((link) =>
        buildFaviconSources({
          url: link.url,
          icon: link.icon,
          iconUrl: link.iconUrl,
          faviconUrl: link.metadata?.faviconUrl ?? link.faviconUrl
        }).filter(isRemoteFaviconSource)
      )
    );
  }

  const { catalog: links } = await fileSnapshot();
  return new Set(
    links.flatMap((link) =>
      buildFaviconSources({
        url: link.url,
        icon: link.icon,
        iconUrl: link.iconUrl,
        faviconUrl: link.metadata?.faviconUrl ?? link.faviconUrl
      }).filter(isRemoteFaviconSource)
    )
  );
}
