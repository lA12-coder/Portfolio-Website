import { createHash, timingSafeEqual } from "node:crypto";
import type { User } from "@shared/schema";
import { ENV } from "./_core/env";

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;

type AttemptBucket = {
  count: number;
  resetAt: number;
};

const loginAttempts = new Map<string, AttemptBucket>();

export const ADMIN_SESSION_APP_ID = "portfolio";

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function safeEqual(left: string, right: string) {
  return timingSafeEqual(digest(left), digest(right));
}

export function adminCredentialsConfigured() {
  return ENV.adminUsername.length > 0 && ENV.adminPassword.length > 0;
}

export function adminOpenId(username = ENV.adminUsername) {
  return `admin:${username}`;
}

export function isAdminOpenId(openId: string) {
  return adminCredentialsConfigured() && openId === adminOpenId();
}

export function credentialsMatch(username: string, password: string) {
  if (!adminCredentialsConfigured()) return false;
  const usernameMatches = safeEqual(username, ENV.adminUsername);
  const passwordMatches = safeEqual(password, ENV.adminPassword);
  return usernameMatches && passwordMatches;
}

export function syntheticAdminUser(now = new Date()): User {
  return {
    id: 0,
    openId: adminOpenId(),
    name: ENV.adminUsername,
    email: null,
    loginMethod: "password",
    role: "admin",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
  };
}

export function loginAttemptAllowed(key: string, now = Date.now()) {
  const bucket = loginAttempts.get(key);
  if (!bucket || bucket.resetAt <= now) return true;
  return bucket.count < MAX_LOGIN_ATTEMPTS;
}

export function recordLoginFailure(key: string, now = Date.now()) {
  const bucket = loginAttempts.get(key);
  if (!bucket || bucket.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return;
  }
  bucket.count += 1;
}

export function clearLoginFailures(key: string) {
  loginAttempts.delete(key);
}
