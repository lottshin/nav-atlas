"use server";

import { AuthError, CredentialsSignin } from "next-auth";

import { signIn } from "@/auth";
import { resolveAdminLocale } from "@/lib/admin-locale";

export type LoginState = {
  error?: string;
};

export async function authenticate(_: LoginState, formData: FormData): Promise<LoginState> {
  const locale = resolveAdminLocale(typeof formData.get("locale") === "string" ? String(formData.get("locale")) : null);

  try {
    await signIn("credentials", {
      username: formData.get("username"),
      password: formData.get("password"),
      redirectTo: "/admin"
    });

    return {};
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code === "cooldown") {
      return { error: locale === "zh" ? "登录尝试过多，请稍等一分钟再试。" : "Too many attempts. Try again in a minute." };
    }
    if (error instanceof AuthError) {
      return {
        error: locale === "zh" ? "账号或密码不正确。" : "Incorrect username or password."
      };
    }

    throw error;
  }
}
