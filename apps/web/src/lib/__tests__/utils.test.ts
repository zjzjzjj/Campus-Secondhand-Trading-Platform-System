import { describe, expect, it } from "vitest";
import { avatarGradient, cn, safeNextPath, truncate, yuan } from "../utils";

describe("web utilities", () => {
  it("only allows internal next paths", () => {
    expect(safeNextPath("/orders", "/")).toBe("/orders");
    expect(safeNextPath("/listings/l_01?from=login")).toBe("/listings/l_01?from=login");
    expect(safeNextPath("https://evil.example.com")).toBe("/");
    expect(safeNextPath("//evil.example.com")).toBe("/");
    expect(safeNextPath("/\\outside.test")).toBe("/");
    expect(safeNextPath("/\t/other.test")).toBe("/");
    expect(safeNextPath(null, "/admin")).toBe("/admin");
  });

  it("formats prices and truncates long text", () => {
    expect(yuan(19900)).toBe("¥199");
    expect(yuan(1990)).toBe("¥19.90");
    expect(truncate("青禾集市校园二手交易", 4)).toBe("青禾集市…");
    expect(truncate("短文本", 10)).toBe("短文本");
  });

  it("merges class names and returns deterministic avatar gradients", () => {
    expect(cn("px-2", false && "hidden", "py-1")).toBe("px-2 py-1");
    expect(avatarGradient("林小满")).toBe(avatarGradient("林小满"));
    expect(avatarGradient("林小满")).toContain("from-");
  });
});