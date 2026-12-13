"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { saveVerification } from "@/lib/link-verifications";

export async function verifyInBrowser(id: string, key:string, source: string, result: string) {
  if (!(await auth())?.user) return false;
  if (source !== "direct" && source !== "other") return false;
  if (result !== "works" && result !== "missing" && result !== "fails" && result !== "clear") return false;
  const saved = await saveVerification(id, key, source, result);
  if (saved) revalidatePath("/admin/health");
  return saved;
}
