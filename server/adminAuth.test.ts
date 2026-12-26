import { beforeEach, describe, expect, it } from "vitest";
import {
  clearLoginFailures,
  credentialsMatch,
  loginAttemptAllowed,
  recordLoginFailure,
} from "./adminAuth";

describe("admin password login", () => {
  beforeEach(() => {
    process.env.ADMIN_USERNAME = "admin";
    process.env.ADMIN_PASSWORD = "correct-password";
    clearLoginFailures("test-ip");
  });

  it("accepts the configured username and password", async () => {
    const { ENV } = await import("./_core/env");
    ENV.adminUsername = "admin";
    ENV.adminPassword = "correct-password";

    expect(credentialsMatch("admin", "correct-password")).toBe(true);
    expect(credentialsMatch("admin", "wrong-password")).toBe(false);
    expect(credentialsMatch("other", "correct-password")).toBe(false);
  });

  it("blocks repeated failed attempts", () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(loginAttemptAllowed("test-ip")).toBe(true);
      recordLoginFailure("test-ip");
    }

    expect(loginAttemptAllowed("test-ip")).toBe(false);
  });
});
