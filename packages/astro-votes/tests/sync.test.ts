import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  buildVoteData,
  fetchUmamiValues,
  fold,
  readVoteData,
  sameItems,
  UMAMI_ROW_LIMIT,
  type ValueRow,
  writeVoteData,
} from "../src/sync";

describe("sameItems", () => {
  it("compares counts regardless of key order", () => {
    const a = { x: { up: 1, down: 0 }, y: { up: 0, down: 2 } };
    expect(sameItems(a, { y: { up: 0, down: 2 }, x: { up: 1, down: 0 } })).toBe(true);
    expect(sameItems(a, { x: { up: 1, down: 0 } })).toBe(false);
    expect(sameItems(a, { x: { up: 2, down: 0 }, y: { up: 0, down: 2 } })).toBe(false);
  });
});

describe("fold", () => {
  it("subtracts undo ops and clamps at zero", () => {
    expect(
      fold([
        { value: "a:up", total: 5 },
        { value: "a:up-undo", total: 2 },
        { value: "a:down", total: 1 },
        { value: "b:down", total: 1 },
        { value: "b:down-undo", total: 3 },
      ]),
    ).toEqual({ a: { up: 3, down: 1 } });
  });

  it("sums rows for the same value from split windows", () => {
    expect(
      fold([
        { value: "a:up", total: 2 },
        { value: "a:up", total: 3 },
      ]),
    ).toEqual({ a: { up: 5, down: 0 } });
  });

  it("ignores values that are not votes and sorts items", () => {
    const items = fold([
      { value: "zeta:up", total: 1 },
      { value: "nonsense", total: 9 },
      { value: "alpha:down", total: 1 },
    ]);
    expect(Object.keys(items)).toEqual(["alpha", "zeta"]);
  });
});

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const base = {
  apiUrl: "https://api.umami.is/v1/",
  apiKey: "key",
  websiteId: "site",
  startAt: 0,
  endAt: 1_000_000,
  requestGap: 0,
  retryDelay: 0,
};

describe("fetchUmamiValues", () => {
  it("sends the right query and auth header", async () => {
    const fetch = vi.fn(async () => response([{ value: "a:up", total: "4" }]));
    const rows = await fetchUmamiValues({ ...base, fetch });
    expect(rows).toEqual([{ value: "a:up", total: 4 }]);

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.pathname).toBe("/v1/websites/site/event-data/values");
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      startAt: "0",
      endAt: "1000000",
      eventName: "vote",
      propertyName: "vote",
    });
    const headers = init.headers as Record<string, string>;
    expect(headers["x-umami-api-key"]).toBe("key");
    expect(headers["authorization"]).toBeUndefined();
  });

  it("sends a bearer token to a self-hosted instance", async () => {
    const fetch = vi.fn(async () => response([]));
    await fetchUmamiValues({ ...base, apiUrl: "https://stats.example.com/api", fetch });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["authorization"]).toBe("Bearer key");
    expect(headers["x-umami-api-key"]).toBeUndefined();
  });

  it("drops every trailing slash from the API URL", async () => {
    const fetch = vi.fn(async () => response([]));
    await fetchUmamiValues({ ...base, apiUrl: "https://stats.example.com/api///", fetch });
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(new URL(url).pathname).toBe("/api/websites/site/event-data/values");
  });

  it("splits a window that hits the row limit", async () => {
    const full: ValueRow[] = Array.from({ length: UMAMI_ROW_LIMIT }, (_, i) => ({ value: `p${i}:up`, total: 1 }));
    const fetch = vi.fn(async (url: string | URL | Request) => {
      const params = new URL(String(url)).searchParams;
      const whole = params.get("startAt") === "0" && params.get("endAt") === "1000000";
      return response(whole ? full : full.slice(0, 50));
    });
    const rows = await fetchUmamiValues({ ...base, fetch });
    expect(fetch).toHaveBeenCalledTimes(3);
    const halves = fetch.mock.calls.slice(1).map(([u]) => new URL(String(u)).searchParams);
    expect(halves.map((p) => [p.get("startAt"), p.get("endAt")])).toEqual([
      ["0", "500000"],
      ["500001", "1000000"],
    ]);
    expect(rows).toHaveLength(100);
  });

  it("fails loudly on errors and odd shapes", async () => {
    await expect(fetchUmamiValues({ ...base, fetch: async () => response({ error: "no" }, 401) })).rejects.toThrow(
      /401/,
    );
    await expect(fetchUmamiValues({ ...base, fetch: async () => response({ data: [] }) })).rejects.toThrow(
      /expected an array/,
    );
    await expect(fetchUmamiValues({ ...base, fetch: async () => response([{ value: 1 }]) })).rejects.toThrow(
      /Unexpected Umami row/,
    );
  });

  it("waits between requests, but not before the first", async () => {
    vi.useFakeTimers();
    try {
      const full = Array.from({ length: UMAMI_ROW_LIMIT }, (_, i) => ({ value: `p${i}:up`, total: 1 }));
      const fetch = vi.fn(async () => response([])).mockResolvedValueOnce(response(full));
      const done = fetchUmamiValues({ ...base, requestGap: 1000, fetch });
      await vi.advanceTimersByTimeAsync(0);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(999);
      expect(fetch).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetch).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1000);
      await done;
      expect(fetch).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports the status when the error body cannot be read", async () => {
    const broken = {
      ok: false,
      status: 503,
      headers: new Headers(),
      text: async () => Promise.reject(new Error("gone")),
    } as Response;
    await expect(fetchUmamiValues({ ...base, fetch: async () => broken })).rejects.toThrow(/failed with 503: $/);
  });

  it("gives up on a tiny window that is still full", async () => {
    const full = Array.from({ length: UMAMI_ROW_LIMIT }, (_, i) => ({ value: `p${i}:up`, total: 1 }));
    await expect(fetchUmamiValues({ ...base, endAt: 30_000, fetch: async () => response(full) })).rejects.toThrow(
      /cannot split/,
    );
  });
});

describe("writeVoteData", () => {
  it("writes formatted JSON with a trailing newline", async () => {
    const dir = await mkdtemp(join(tmpdir(), "votes-"));
    try {
      const path = join(dir, "nested", "votes.json");
      await writeVoteData(path, buildVoteData({ a: { up: 1, down: 0 } }, new Date(SYNC)));
      const text = await readFile(path, "utf8");
      expect(text.endsWith("}\n")).toBe(true);
      expect(JSON.parse(text)).toEqual({ updated: SYNC, items: { a: { up: 1, down: 0 } } });
      expect(await readVoteData(path)).toEqual({ updated: SYNC, items: { a: { up: 1, down: 0 } } });
      expect(await readVoteData(join(dir, "missing.json"))).toBeNull();

      await writeFile(path, JSON.stringify({ items: { a: { up: 1, down: 0 } } }));
      expect(await readVoteData(path)).toEqual({ updated: null, items: { a: { up: 1, down: 0 } } });
      for (const other of ["null", "[1]", '{"items":null}']) {
        await writeFile(path, other);
        expect(await readVoteData(path)).toBeNull();
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

const SYNC = "2026-10-08T18:30:00.000Z";

describe("fetchUmamiValues retries", () => {
  const ok = () => response([{ value: "a:up", total: 1 }]);

  it.each([
    ["a rate limit", async () => response({ error: "slow down" }, 429)],
    ["a server error", async () => response({ error: "oops" }, 502)],
    ["a network error", async () => Promise.reject(new TypeError("fetch failed"))],
  ])("tries again after %s", async (_name, failure) => {
    const fetch = vi
      .fn<() => Promise<Response>>(failure)
      .mockImplementationOnce(failure)
      .mockImplementationOnce(async () => ok());
    expect(await fetchUmamiValues({ ...base, fetch })).toEqual([{ value: "a:up", total: 1 }]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("gives up after five tries, with the last error", async () => {
    const limited = vi.fn(async () => response({ error: "slow down" }, 429));
    await expect(fetchUmamiValues({ ...base, fetch: limited })).rejects.toThrow(/failed with 429/);
    expect(limited).toHaveBeenCalledTimes(5);

    const offline = vi.fn(async () => Promise.reject(new TypeError("fetch failed")));
    await expect(fetchUmamiValues({ ...base, fetch: offline })).rejects.toThrow("fetch failed");
    expect(offline).toHaveBeenCalledTimes(5);
  });

  it("does not repeat a request that cannot succeed", async () => {
    const fetch = vi.fn(async () => response({ error: "no" }, 401));
    await expect(fetchUmamiValues({ ...base, fetch })).rejects.toThrow(/401/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  describe("with Retry-After", () => {
    const limited = (value: string) => new Response("", { status: 429, headers: { "retry-after": value } });

    it.each([
      ["seconds", "20"],
      ["a date", new Date(20_000).toUTCString()],
    ])("waits as long as asked, given as %s", async (_name, value) => {
      vi.useFakeTimers({ now: 0 });
      try {
        const fetch = vi.fn(async () => ok()).mockImplementationOnce(async () => limited(value));
        const rows = fetchUmamiValues({ ...base, fetch });
        await vi.advanceTimersByTimeAsync(19_999);
        expect(fetch).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(await rows).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it("fails right away when the wait is over a minute", async () => {
      const fetch = vi.fn(async () => limited("3600"));
      await expect(fetchUmamiValues({ ...base, fetch })).rejects.toThrow(/429/);
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("uses its own pause when the header makes no sense", async () => {
      const fetch = vi.fn(async () => ok()).mockImplementationOnce(async () => limited("soon"));
      expect(await fetchUmamiValues({ ...base, fetch })).toHaveLength(1);
    });
  });
});
