/**
 * Verifies the digest/news feed read path enforces the user-visibility invariant
 * client-side as defense-in-depth: stories must be moderation_status='approved'
 * AND have a non-null published_at (mirrors red-team finding A-4 / the shared
 * "stories require approved + published" invariant). A regression here could
 * surface pre-moderation rows on a single RLS slip.
 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type Call = { method: string; args: unknown[] };
const calls: Call[] = [];
const mockResult: { data: unknown[]; error: unknown } = { data: [], error: null };

jest.mock("@sentry/react-native", () => ({ captureException: jest.fn(), setUser: jest.fn() }));
jest.mock("@/lib/supabase", () => {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "in", "not", "eq", "order", "limit", "gte"]) {
    b[m] = (...args: unknown[]) => {
      calls.push({ method: m, args });
      return b;
    };
  }
  b.then = (onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) =>
    Promise.resolve(mockResult).then(onF, onR);
  b.maybeSingle = () => Promise.resolve(mockResult);
  return {
    supabase: {
      from: (table: string) => {
        calls.push({ method: "from", args: [table] });
        return b;
      },
    },
  };
});

import { useStories } from "../useStories";

let renderer: TestRenderer.ReactTestRenderer;
let captured: ReturnType<typeof useStories>;

function Harness({ cats }: { cats: string[] }) {
  captured = useStories(cats);
  return null;
}

async function renderStories(cats: string[]) {
  // gcTime: 0 so react-query collects the query immediately on unmount and
  // leaves no lingering garbage-collection timer (open handle) after the test.
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(Harness, { cats }),
      ),
    );
  });
  // Let react-query run the (async) queryFn and propagate the result back into
  // `captured` via re-render. Poll a few ticks: stop once data lands or the
  // query is idle (the disabled/enabled-guard case never fetches).
  for (let i = 0; i < 15; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    if (captured && (captured.data !== undefined || captured.fetchStatus === "idle")) break;
  }
}

beforeEach(() => {
  calls.length = 0;
  mockResult.data = [];
  mockResult.error = null;
});

afterEach(() => {
  act(() => renderer?.unmount());
});

describe("useStories — feed query", () => {
  it("filters to approved + published stories for the requested categories", async () => {
    mockResult.data = [{ id: "story-1", title: "Approved & published" }];
    await renderStories(["ai", "finance"]);

    expect(calls).toContainEqual({ method: "from", args: ["stories"] });
    expect(calls).toContainEqual({ method: "eq", args: ["moderation_status", "approved"] });
    expect(calls).toContainEqual({ method: "not", args: ["published_at", "is", null] });
    expect(calls).toContainEqual({ method: "in", args: ["category_slug", ["ai", "finance"]] });

    expect(captured.data).toEqual([{ id: "story-1", title: "Approved & published" }]);
  });

  it("does not query at all when no categories are selected (enabled guard)", async () => {
    await renderStories([]);
    expect(calls).toHaveLength(0);
    expect(captured.fetchStatus).toBe("idle");
  });
});
