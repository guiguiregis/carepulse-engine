import { describe, expect, it } from "vitest";
import { clinicCacheKey, shouldClearClinicCache } from "./session-cache";

describe("clinic session cache", () => {
  it("uses a stable key for the signed-in clinic", () => {
    expect(clinicCacheKey("harbor")).toBe("harbor");
    expect(clinicCacheKey(undefined)).toBe("signed-out");
  });

  it("clears cached records only when the clinic changes", () => {
    expect(shouldClearClinicCache("harbor", "north")).toBe(true);
    expect(shouldClearClinicCache("signed-out", "harbor")).toBe(true);
    expect(shouldClearClinicCache("harbor", "harbor")).toBe(false);
  });
});
