import { createRemoteJWKSet, jwtVerify } from "jose";
import { ENV } from "./_core/env";

export type NeonAuthIdentity = {
  id: string;
  email: string;
  name: string;
};

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function authOrigin() {
  if (!ENV.neonAuthBaseUrl) {
    throw new Error("NEON_AUTH_BASE_URL is not configured");
  }
  return new URL(ENV.neonAuthBaseUrl).origin;
}

function getJwks() {
  const jwksUrl = ENV.neonAuthJwksUrl || (ENV.neonAuthBaseUrl ? `${ENV.neonAuthBaseUrl.replace(/\/$/, "")}/.well-known/jwks.json` : "");
  if (!jwksUrl) {
    throw new Error("NEON_AUTH_JWKS_URL is not configured");
  }
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
  }
  return jwks;
}

export function neonAdminOpenId(userId: string) {
  return `neon:${userId}`;
}

export function allowedAdminEmails() {
  return [ENV.adminGoogleEmail, ENV.ownerEmail]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedAdminEmail(email: string | null | undefined) {
  if (!email) return false;
  const allowed = allowedAdminEmails();
  return allowed.length > 0 && allowed.includes(email.trim().toLowerCase());
}

export async function verifyNeonAuthToken(token: string): Promise<NeonAuthIdentity | null> {
  if (!token || !ENV.neonAuthBaseUrl) return null;

  try {
    const origin = authOrigin();
    const { payload } = await jwtVerify(token, getJwks(), {
      algorithms: ["EdDSA"],
      issuer: origin,
      audience: origin,
    });

    const id = typeof payload.sub === "string" ? payload.sub : typeof payload.id === "string" ? payload.id : "";
    const email = typeof payload.email === "string" ? payload.email : "";
    const name = typeof payload.name === "string" ? payload.name : email;

    if (!id || !email) return null;
    return { id, email, name };
  } catch (error) {
    console.warn("[Auth] Neon Auth token verification failed", String(error));
    return null;
  }
}
