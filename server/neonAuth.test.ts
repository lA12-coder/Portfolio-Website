import { afterEach, describe, expect, it } from "vitest";
import { allowedAdminEmails, isAllowedAdminEmail, neonAdminOpenId } from "./neonAuth";
import { ENV } from "./_core/env";

describe("neon admin allowlist", () => {
  const originalGoogle = ENV.adminGoogleEmail;
  const originalOwner = ENV.ownerEmail;

  afterEach(() => {
    ENV.adminGoogleEmail = originalGoogle;
    ENV.ownerEmail = originalOwner;
  });

  it("builds a stable Neon admin openId", () => {
    expect(neonAdminOpenId("user-1")).toBe("neon:user-1");
  });

  it("allows only configured admin emails", () => {
    ENV.adminGoogleEmail = "Admin@Example.com";
    ENV.ownerEmail = "";

    expect(allowedAdminEmails()).toEqual(["admin@example.com"]);
    expect(isAllowedAdminEmail("admin@example.com")).toBe(true);
    expect(isAllowedAdminEmail("other@example.com")).toBe(false);
    expect(isAllowedAdminEmail(null)).toBe(false);
  });
});
