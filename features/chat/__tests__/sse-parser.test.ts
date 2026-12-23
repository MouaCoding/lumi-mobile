jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));

import { createSSEParser } from "../lib/stream-chat";

const line = (content: string) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n`;

function run(chunks: string[]) {
  const out: string[] = [];
  const parser = createSSEParser((c) => out.push(c));
  chunks.forEach((c) => parser.push(c));
  return { out, done: parser.end() };
}

describe("createSSEParser", () => {
  it("joins an event that arrives split across network chunks", () => {
    const text = line("Hello");
    expect(run([text.slice(0, 15), text.slice(15)]).out).toEqual(["Hello"]);
  });

  it("keeps going after a malformed line instead of stalling on it", () => {
    expect(run(["data: {broken\n", line("still here"), "data: [DONE]\n"])).toEqual({
      out: ["still here"], done: true,
    });
  });

  it("handles a last event with no trailing newline", () => {
    expect(run([line("a"), line("b").trimEnd()]).out).toEqual(["a", "b"]);
  });

  it("ignores anything after the end marker", () => {
    expect(run([line("a") + "data: [DONE]\n" + line("late"), line("later")]).out).toEqual(["a"]);
  });
});
