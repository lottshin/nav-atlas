"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SiteIcon } from "@/components/icons";
import { isRemoteFaviconSource, preferredFaviconSources } from "@/lib/favicon-sources";

type WebsiteIconProps = {
  linkId?: string;
  url: string;
  icon: string;
  iconUrl?: string | null;
  faviconUrl?: string | null;
  preferredSource?: string | null;
  title: string;
  fallback?: ReactNode;
  eager?: boolean;
};

// A version for HTTP caching only. The server looks up the current sources by
// ID, so we don't place third-party URLs or their query strings in proxy URLs.
function proxyUrl(id: string, sources: string[]) {
  let hash = 0;
  for (const char of sources.join("\n")) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return "/api/favicon?" + new URLSearchParams({ linkId: id, auto: "1", v: hash.toString(36) });
}

export function WebsiteIcon(props: WebsiteIconProps) {
  const sources = preferredFaviconSources(props, props.preferredSource);
  const first = sources[0];
  if (first && isRemoteFaviconSource(first) && props.linkId) {
    // One local request covers every candidate. Preserve the browser fallback
    // for visitors on a different network from the directory server.
    sources.unshift(proxyUrl(props.linkId, sources));
  }

  return <IconImage key={JSON.stringify(sources)} sources={sources} eager={props.eager}
    fallback={props.fallback ?? <SiteIcon name={props.icon || "globe"} className="listing-icon-svg listing-icon-svg--fallback" />} />;
}

function IconImage({ sources, fallback, eager }: { sources: string[]; fallback: ReactNode; eager?: boolean }) {
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const src = sources[index];
  const imageRef = useRef<HTMLImageElement | null>(null);
  const advance = useCallback(() => {
    // The complete check and the error event may both observe the same miss.
    setIndex(current => current === index ? current + 1 : current);
  }, [index]);

  useEffect(() => {
    const image = imageRef.current;
    if (!image?.complete) return;
    if (image.naturalWidth) setReady(true);
    else advance();
  }, [src, advance]);

  // A direct request can hang without firing an error. Give a backup a head
  // start, but don't discard the current image unless the backup really loads.
  const next = sources[index + 1];
  useEffect(() => {
    const current = imageRef.current;
    if (ready || !current || !src || !next || !isRemoteFaviconSource(src) || !isRemoteFaviconSource(next)) return;
    const alternative = new Image();
    const timer = window.setTimeout(() => {
      if (current.complete) return;
      alternative.referrerPolicy = "no-referrer";
      alternative.onload = () => {
        if (imageRef.current === current && !current.complete && alternative.naturalWidth) advance();
      };
      alternative.src = next;
    }, 1500);
    return () => {
      window.clearTimeout(timer);
      alternative.onload = null;
    };
  }, [src, next, ready, advance]);

  return (
    <span className="listing-favicon-shell" aria-hidden="true">
      {!ready && fallback}
      {src && <img
        key={src}
        ref={imageRef}
        src={src}
        alt=""
        className={ready ? "listing-favicon is-ready" : "listing-favicon"}
        decoding="async"
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        referrerPolicy="no-referrer"
        onLoad={() => setReady(true)}
        onError={advance}
      />}
    </span>
  );
}
