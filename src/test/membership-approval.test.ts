import { describe, expect, it } from "vitest";
import { isMembershipApproved } from "@/features/membership/approval";

describe("membership approval visibility", () => {
  it("shows membership only after an administrator approves it", () => {
    expect(isMembershipApproved("approved")).toBe(true);
    expect(isMembershipApproved("pending")).toBe(false);
    expect(isMembershipApproved("rejected")).toBe(false);
  });
});