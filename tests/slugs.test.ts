import { describe, expect, it } from "vitest";
import { quoteSlug, visitorRange, visitorSlug } from "@/lib/slugs";

const id = "a5d87638-a03f-44b5-afb4-fd5199efbe82";

describe("addresses", () => {
  it("names a visitor once there is a name", () => {
    expect(visitorSlug(id)).toBe("a5d87638");
    expect(visitorSlug(id, "Société Générale")).toBe("societe-generale-a5d87638");
    expect(visitorSlug(id, "—")).toBe("a5d87638");
  });

  it("finds the visitor whatever the name says now", () => {
    const range = ["a5d87638-0000-0000-0000-000000000000", "a5d87638-ffff-ffff-ffff-ffffffffffff"];
    expect(visitorRange("a5d87638")).toEqual(range);
    expect(visitorRange("old-name-a5d87638")).toEqual(range);
    expect(visitorRange(id)).toEqual([id, id]);
    expect(visitorRange("nobody")).toBeNull();
    expect(visitorRange("")).toBeNull();
  });

  it("uses the devis number", () => {
    expect(quoteSlug("D-2026-001")).toBe("d-2026-001");
  });
});
