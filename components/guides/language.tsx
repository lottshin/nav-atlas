"use client";

import { publicTitle } from "@/lib/site-brand";
import { useRouter } from "next/navigation";

export function Language({ en }: { en: boolean }) {
  const router = useRouter();
  return <button type="button" onClick={() => {
    document.cookie = "nav-language=" + (en ? "zh" : "en") + "; Path=/; Max-Age=31536000; SameSite=Lax";
    document.title = publicTitle(!en);
    router.refresh();
  }}>{en ? "中文" : "EN"}</button>;
}
