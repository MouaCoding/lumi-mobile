/**
 * Regression test for F-1 (docs/ENGINEERING_AUDIT.md): the Bites daily-digest
 * view reads `hook_text` / `fun_fact` / `fun_fact_source_url` off the digest
 * returned by useDigests (see app/(tabs)/index.tsx), but the query's column
 * projection previously omitted them — DigestHook and MorselFooter always
 * rendered nothing. Guards against that column list regressing again.
 */
import React from "react";
import TestRenderer, { act } from "react-test-renderer";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type Call = { method: string; args: unknown[] };
const calls: Call[] = [];
const mockResult: { data: unknown[]; error: unknown } = { data: [], error: null };

jest.mock("@sentry/react-native", () => ({ captureException: jest.fn(), setUser: jest.fn() }));
jest.mock("@/lib/store", () => ({
  useAppStore: (selector: (s: { isPremium: boolean }) => unknown) => selector({ isPremium: false }),
}));
jest.mock("@/lib/supabase", () => {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "in", "eq", "not", "gte", "order", "limit"]) {
    b[m] = (...args: unknown[]) => {
      calls.push({ method: m, args });
      return b;
    };
  }
  b.then = (onF: (v: unknown) => unknown, onR?: (e: unknown) => unknown) =>
    Promise.resolve(mockResult).then(onF, onR);
  return {
    supabase: {
      from: (table: string) => {
        calls.push({ method: "from", args: [table] });
        return b;
      },
    },
  };
});

import { useDigests } from "../hooks/useDigests";
import type { CategorySlug } from "@/constants/categories";

let renderer: TestRenderer.ReactTestRenderer;
let captured: ReturnType<typeof useDigests>;

function Harness({ topics }: { topics: CategorySlug[] }) {
  captured = useDigests(topics, "daily");
  return null;
}

async function renderDigests(topics: CategorySlug[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  act(() => {
    renderer = TestRenderer.create(
      React.createElement(
        QueryClientProvider,
        { client: qc },
        React.createElement(Harness, { topics }),
      ),
    );
  });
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

describe("useDigests — column projection", () => {
  it("selects hook_text, fun_fact, and fun_fact_source_url (Bites mode fields)", async () => {
    await renderDigests(["ai"]);

    const selectCall = calls.find((c) => c.method === "select");
    expect(selectCall).toBeDefined();
    const columns = selectCall!.args[0] as string;

    expect(columns).toContain("hook_text");
    expect(columns).toContain("fun_fact");
    expect(columns).toContain("fun_fact_source_url");
  });
});
