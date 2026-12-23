// Phones stream through expo/fetch; send it to the global fetch stubbed below.
jest.mock("expo/fetch", () => ({
  fetch: (...args: Parameters<typeof fetch>) => globalThis.fetch(...args),
}));

import { parseSSELines } from "../lib/stream-chat";

// ─── parseSSELines ────────────────────────────────────────────────────────────
// Verifies the SSE line-by-line parser used as the full-body fallback in
// streamChat() when resp.body streaming is unavailable (older Android).

function collectDeltas(text: string): { deltas: string[]; done: boolean } {
  const deltas: string[] = [];
  const done = parseSSELines(text, (chunk) => deltas.push(chunk));
  return { deltas, done };
}

describe("parseSSELines", () => {
  it("extracts delta content from a standard SSE chunk", () => {
    const line = `data: ${JSON.stringify({ choices: [{ delta: { content: "Hello" } }] })}`;
    const { deltas } = collectDeltas(line);
    expect(deltas).toEqual(["Hello"]);
  });

  it("returns done=true when [DONE] sentinel is present", () => {
    const text = `data: ${JSON.stringify({ choices: [{ delta: { content: "Hi" } }] })}\ndata: [DONE]`;
    const { done, deltas } = collectDeltas(text);
    expect(done).toBe(true);
    expect(deltas).toEqual(["Hi"]);
  });

  it("returns done=false when [DONE] is absent", () => {
    const text = `data: ${JSON.stringify({ choices: [{ delta: { content: "A" } }] })}`;
    const { done } = collectDeltas(text);
    expect(done).toBe(false);
  });

  it("skips lines starting with : (SSE comments)", () => {
    const text = `: this is a comment\ndata: ${JSON.stringify({ choices: [{ delta: { content: "B" } }] })}`;
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual(["B"]);
  });

  it("skips blank lines", () => {
    const text = `\n\ndata: ${JSON.stringify({ choices: [{ delta: { content: "C" } }] })}\n\n`;
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual(["C"]);
  });

  it("skips lines that do not start with 'data: '", () => {
    const text = `event: update\nid: 1\ndata: ${JSON.stringify({ choices: [{ delta: { content: "D" } }] })}`;
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual(["D"]);
  });

  it("handles malformed JSON inside a data line without throwing", () => {
    const text = "data: {broken json}\ndata: [DONE]";
    expect(() => collectDeltas(text)).not.toThrow();
  });

  it("accumulates deltas from multiple lines in order", () => {
    const make = (c: string) =>
      `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}`;
    const text = [make("one"), make(" two"), make(" three")].join("\n");
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual(["one", " two", " three"]);
  });

  it("does not emit a delta for chunks with no content field", () => {
    const text = `data: ${JSON.stringify({ choices: [{ delta: {} }] })}`;
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual([]);
  });

  it("stops processing after [DONE] — ignores subsequent lines", () => {
    const make = (c: string) =>
      `data: ${JSON.stringify({ choices: [{ delta: { content: c } }] })}`;
    const text = [make("first"), "data: [DONE]", make("should be ignored")].join("\n");
    const { deltas } = collectDeltas(text);
    expect(deltas).toEqual(["first"]);
  });

  it("strips trailing \\r from Windows-style CRLF lines", () => {
    const line =
      "data: " +
      JSON.stringify({ choices: [{ delta: { content: "win" } }] }) +
      "\r";
    const { deltas } = collectDeltas(line);
    expect(deltas).toEqual(["win"]);
  });
});
