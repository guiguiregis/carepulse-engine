import { describe, expect, it } from "vitest";
import { hasDashboardSession } from "./auth-storage";

function tokenExpiringIn(secondsFromNow: number) {
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow;
  const segment = btoa(JSON.stringify({ exp }))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `header.${segment}.sig`;
}

describe("dashboard session", () => {
  it("keeps the dashboard open from the session cookie after the access token expires", () => {
    expect(hasDashboardSession(tokenExpiringIn(-120), "1")).toBe(true);
  });

  it("accepts a still-valid access token with no session cookie", () => {
    expect(hasDashboardSession(tokenExpiringIn(600), undefined)).toBe(true);
  });

  it("sends a signed-out browser to login", () => {
    expect(hasDashboardSession(undefined, undefined)).toBe(false);
    expect(hasDashboardSession(tokenExpiringIn(-120), undefined)).toBe(false);
  });
});
