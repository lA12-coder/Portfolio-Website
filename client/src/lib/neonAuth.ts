import { createAuthClient } from "@neon/auth";
import { BetterAuthReactAdapter } from "@neon/auth/react/adapters";

const authUrl = import.meta.env.VITE_NEON_AUTH_URL as string | undefined;

export const neonAuthClient = authUrl
  ? createAuthClient(authUrl, {
      adapter: BetterAuthReactAdapter({
        fetchOptions: { credentials: "include" },
      }),
    })
  : null;

export function neonAuthConfigured() {
  return Boolean(authUrl);
}

export async function getNeonAuthAccessToken() {
  if (!neonAuthClient) return null;

  const sessionResult = await neonAuthClient.getSession();
  if (!sessionResult.data?.user) return null;

  const tokenClient = neonAuthClient as typeof neonAuthClient & {
    token?: () => Promise<{ data?: { token?: string } | null; error?: { message?: string } | null }>;
  };

  if (typeof tokenClient.token === "function") {
    const tokenResult = await tokenClient.token();
    if (tokenResult.data?.token) return tokenResult.data.token;
  }

  return sessionResult.data.session?.token ?? null;
}
