import { describe, it, expect } from "vitest";
import { protectRequest } from "../src/lib/api-protection";

describe("API protection", () => {

  it("allows the first request", () => {
    expect(
      protectRequest("test-client-one").allowed
    ).toBe(true);
  });

  it("blocks requests above the configured limit", () => {
    const key = "test-client-two";

    for (let i = 0; i < 30; i++) {
      expect(protectRequest(key).allowed).toBe(true);
    }

    expect(protectRequest(key).allowed).toBe(false);
  });

  it("separates different client buckets", () => {
    expect(
      protectRequest("test-client-three").remaining
    ).toBe(29);
  });

});

describe("Developer quotas", () => {
  it("enforces an independent configured limit", () => {
    expect(protectRequest("developer:quota-test", 2).remaining).toBe(1);
    expect(protectRequest("developer:quota-test", 2).remaining).toBe(0);
    expect(protectRequest("developer:quota-test", 2).allowed).toBe(false);
    expect(protectRequest("developer:another-test", 2).allowed).toBe(true);
  });
});
