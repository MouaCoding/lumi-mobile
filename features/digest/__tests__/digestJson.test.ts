import {
  parseEmergingSignals,
  parseTakeaways,
} from "../types/digestJson";

describe("parseEmergingSignals", () => {
  it("returns [] for null, non-arrays and scalars", () => {
    expect(parseEmergingSignals(null)).toEqual([]);
    expect(parseEmergingSignals(undefined)).toEqual([]);
    expect(parseEmergingSignals("nope")).toEqual([]);
    expect(parseEmergingSignals(42)).toEqual([]);
    expect(parseEmergingSignals({ title: "not in an array" })).toEqual([]);
  });

  it("keeps well-formed signals and normalises optional fields", () => {
    const out = parseEmergingSignals([
      { title: "T", summary: "S", why_it_matters: "W", confidence_level: "high" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ title: "T", summary: "S", why_it_matters: "W", confidence_level: "high" });
  });

  // The whole point of the parser: a malformed row must not reach the renderer,
  // where EmergingSignalCard would read .title off undefined.
  it("drops entries missing title or summary", () => {
    expect(parseEmergingSignals([
      { summary: "no title" },
      { title: "no summary" },
      { title: "", summary: "empty title" },
      null,
      "string entry",
      { title: "good", summary: "good" },
    ])).toEqual([
      expect.objectContaining({ title: "good", summary: "good" }),
    ]);
  });

  it("keeps only fully-formed citations and omits the key when none survive", () => {
    const [withCitations] = parseEmergingSignals([
      {
        title: "T", summary: "S",
        citations: [
          { source_name: "A", source_url: "https://a" },
          { source_name: "missing url" },
          { source_url: "https://missing-name" },
        ],
      },
    ]);
    expect(withCitations.citations).toEqual([{ source_name: "A", source_url: "https://a" }]);

    const [noCitations] = parseEmergingSignals([
      { title: "T", summary: "S", citations: [{ source_name: "only name" }] },
    ]);
    expect(noCitations).not.toHaveProperty("citations");
  });

  it("coerces non-string optional fields to null/undefined rather than leaking them", () => {
    const [s] = parseEmergingSignals([
      { title: "T", summary: "S", why_it_matters: 5, category_hint: false, confidence_level: 1 },
    ]);
    expect(s.why_it_matters).toBeNull();
    expect(s.category_hint).toBeNull();
    expect(s.confidence_level).toBeUndefined();
  });
});

describe("parseTakeaways", () => {
  it("returns [] for null and non-arrays", () => {
    expect(parseTakeaways(null)).toEqual([]);
    expect(parseTakeaways({ label: "Watch", text: "x" })).toEqual([]);
  });

  it("keeps entries with both label and text", () => {
    expect(parseTakeaways([{ label: "Watch", text: "Do the thing" }])).toEqual([
      { label: "Watch", text: "Do the thing" },
    ]);
  });

  // ActionableTakeaway keys its icon off label.toLowerCase() — a missing label
  // would throw during render.
  it("drops entries missing label or text", () => {
    expect(parseTakeaways([
      { label: "Watch" },
      { text: "orphan text" },
      { label: "", text: "empty label" },
      { label: "Risk", text: "kept" },
    ])).toEqual([{ label: "Risk", text: "kept" }]);
  });
});
