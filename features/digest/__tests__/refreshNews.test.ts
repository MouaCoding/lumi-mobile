const mockInvoke = jest.fn();
const mockSources: { data: unknown; error: unknown } = { data: [], error: null };
jest.mock("@/lib/supabase", () => {
  const query = {
    select: () => query,
    eq: () => query,
    in: () => Promise.resolve(mockSources),
  };
  return { supabase: { from: () => query, functions: { invoke: (...a: unknown[]) => mockInvoke(...a) } } };
});

import { refreshNews } from "../lib/refreshNews";

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const fetched = () => mockInvoke.mock.calls.map(([name, opts]) => [name, opts.body.source_id]);

beforeEach(() => {
  mockInvoke.mockReset().mockResolvedValue({ data: {}, error: null });
  mockSources.error = null;
  mockSources.data = [
    { id: "never", category_slug: "ai", last_fetched_at: null },
    { id: "months-old", category_slug: "ai", last_fetched_at: "2026-08-02T18:12:06Z" },
    { id: "recent", category_slug: "science", last_fetched_at: minutesAgo(20) },
  ];
});

it("fetches only sources that haven't been read in the last hour", async () => {
  await refreshNews(["ai", "science"]);
  expect(fetched()).toEqual([["ingest", "never"], ["ingest", "months-old"]]);
});

it("leaves out topics that have no source", async () => {
  await expect(refreshNews(["finance", "ai"])).resolves.toEqual(["ai"]);
});

it("carries on when a source can't be read", async () => {
  mockInvoke.mockRejectedValueOnce(new Error("timed out"));
  await expect(refreshNews(["ai"])).resolves.toEqual(["ai"]);
  expect(mockInvoke).toHaveBeenCalledTimes(2);
});

it("doesn't rule any topic out when the sources can't be loaded", async () => {
  mockSources.data = null;
  mockSources.error = { message: "offline" };
  await expect(refreshNews(["finance"])).resolves.toEqual(["finance"]);
});
