import { describe, expect, it } from "vitest";
import { clinicLocalInputToUtc, formatInClinic, utcToClinicLocalInput } from "./clinic-time";

describe("clinic time", () => {
  it("treats the form value as America/New_York wall time", () => {
    const utc = clinicLocalInputToUtc("2026-12-16T10:00", "America/New_York");
    expect(utc).toBe("2026-12-16T15:00:00.000Z");
    expect(utcToClinicLocalInput(utc, "America/New_York")).toBe("2026-12-16T10:00");
  });

  it("labels the clinic zone instead of UTC", () => {
    expect(formatInClinic("2026-12-16T15:00:00.000Z", "America/New_York")).toContain("10:00");
    expect(formatInClinic("2026-12-16T15:00:00.000Z", "America/New_York")).toContain("EST");
  });
});
