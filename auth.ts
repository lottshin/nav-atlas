import { randomUUID } from "node:crypto";
import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { getAdminPassword, getAdminUsername, sessionKey, safeEqualSecret } from "@/lib/auth-env";
import { loginBudget } from "@/lib/login-limit";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & { loginId: string };
  }
}

class LoginCooldown extends CredentialsSignin {
  code = "cooldown";
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: sessionKey(),
  trustHost: true,
  pages: {
    signIn: "/admin/login"
  },
  session: {
    strategy: "jwt",
    maxAge: 12 * 60 * 60
  },
  callbacks: {
    jwt({ token, user }) {
      // Namespace tab-local recovery drafts without exposing the session token.
      if (user) token.loginId = randomUUID();
      return typeof token.loginId === "string" ? token : null;
    },
    session({ session, token }) {
      session.user.loginId = String(token.loginId);
      return session;
    }
  },
  providers: [
    Credentials({
      name: "admin login",
      credentials: {
        username: { label: "username", type: "text" },
        password: { label: "password", type: "password" }
      },
      authorize(credentials, request) {
        const budget = loginBudget(request.headers);
        if (budget.limited) throw new LoginCooldown();
        const adminUsername = getAdminUsername();
        const adminPassword = getAdminPassword();
        const username = typeof credentials?.username === "string" ? credentials.username : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";

        const usernameMatches = safeEqualSecret(username, adminUsername);
        const passwordMatches = safeEqualSecret(password, adminPassword);

        budget.record(usernameMatches && passwordMatches);
        if (usernameMatches && passwordMatches) {
          return {
            id: "admin",
            name: adminUsername
          };
        }

        return null;
      }
    })
  ]
});
