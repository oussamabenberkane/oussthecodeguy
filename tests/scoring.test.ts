import { describe, expect, it } from "vitest";
import { HOT_THRESHOLD, scoreVisitor, type VisitorSignals } from "@/lib/engagement";
import { asUuid, clientIp, rateLimiter } from "@/lib/request";

const quiet: VisitorSignals = {
  id: "v", label: null, company: null, visits: 1, sessions: 1, cv: 0, contact: 0, chats: 0,
  sections: 0, longestMs: 0, lastSeen: "", country: null, city: null,
};
const score = (signals: Partial<VisitorSignals>) => scoreVisitor({ ...quiet, ...signals });

describe("engagement score", () => {
  it("is zero for one quiet visit", () => {
    expect(score({})).toMatchObject({ score: 0, reasons: [] });
  });

  it("adds up what a visitor did, with a reason for each", () => {
    const s = score({ visits: 2, cv: 1, sections: 5, longestMs: 130_000 });
    expect(s.score).toBe(2 + 4 + 1 + 1);
    expect(s.reasons).toEqual(["Came back", "Downloaded CV", "Viewed 5 sections", "Stayed 2+ min"]);
  });

  it("caps chat questions at three points", () => {
    expect(score({ chats: 1 }).score).toBe(1);
    expect(score({ chats: 40 }).score).toBe(3);
  });

  it("is hot after a CV download on a return visit, not after a CV download alone", () => {
    expect(score({ cv: 1 }).score).toBeLessThan(HOT_THRESHOLD);
    expect(score({ cv: 1, visits: 2 }).score).toBeGreaterThanOrEqual(HOT_THRESHOLD);
  });
});

describe("request helpers", () => {
  it("limit a caller, then let them back in", () => {
    const wait = rateLimiter(2, 1000);
    expect([wait("a", 0), wait("a", 100), wait("b", 100)]).toEqual([0, 0, 0]);
    expect(wait("a", 200)).toBe(800);
    expect(wait("a", 1001)).toBe(0);
  });

  it("accept only real ids", () => {
    expect(asUuid("3F2504E0-4F89-41D3-9A0C-0305E82C3301")).toBe("3f2504e0-4f89-41d3-9a0c-0305e82c3301");
    for (const bad of ["", "1", null, {}, "x3f2504e0-4f89-41d3-9a0c-0305e82c3301"]) expect(asUuid(bad)).toBeNull();
  });

  it("read the caller's address from the proxy headers", () => {
    const from = (headers: Record<string, string>) => clientIp(new Request("https://x.test", { headers }));
    expect(from({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" })).toBe("1.2.3.4");
    expect(from({ "x-real-ip": "9.9.9.9" })).toBe("9.9.9.9");
    expect(from({})).toBe("unknown");
  });
});
