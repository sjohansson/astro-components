// @vitest-environment node
import { describe, expect, it } from "vitest";

describe("server import", () => {
  it("loads without a DOM and renders markup", async () => {
    expect(typeof HTMLElement).toBe("undefined");
    const votes = await import("../src/index");
    expect(typeof votes.VoteButtonsElement).toBe("function");
    expect(votes.voteButtonsHTML({ up: 3, down: 1, state: null })).toContain('data-count="up">3<');
  });

  it("escapes a count that is not a number", async () => {
    const votes = await import("../src/index");
    // A JavaScript caller is not held to the number type.
    const html = votes.voteButtonsHTML({ up: "<img src=x>" as unknown as number, down: 0 });
    expect(html).toContain('data-count="up">&lt;img src=x&gt;<');
    expect(html).not.toContain("<img");
  });
});
