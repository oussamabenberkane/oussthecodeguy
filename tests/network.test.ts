import { describe, expect, it } from "vitest";
import { companyNetwork } from "@/lib/network";

describe("companyNetwork", () => {
  it("recognises a company that runs its own network", () => {
    expect(companyNetwork({ org: "eBay, Inc", isp: "eBay, Inc", type: "business" })).toBe("eBay, Inc");
    expect(companyNetwork({ org: "Google LLC", isp: "Google LLC", type: "hosting" })).toBe("Google LLC");
  });

  it("recognises a company's line on a provider's network", () => {
    expect(companyNetwork({ org: "Initech LLC", isp: "Big Telecom", type: "isp" })).toBe("Initech LLC");
    expect(companyNetwork({ org: "Initech LLC", isp: "Big Telecom" })).toBe("Initech LLC");
  });

  it("leaves out home and mobile connections, and unknown ones", () => {
    expect(companyNetwork({ org: "Orange S.A.", isp: "Orange S.A.", type: "isp" })).toBeNull();
    expect(
      companyNetwork({ org: "Comcast IP Services, L.L.C.", isp: "Comcast Cable Communications, LLC", type: "isp" }),
    ).toBeNull();
    expect(companyNetwork({ org: "Telecom Algeria", isp: "Telecom Algeria" })).toBeNull();
    expect(companyNetwork({ org: "", isp: "", type: "" })).toBeNull();
  });
});
