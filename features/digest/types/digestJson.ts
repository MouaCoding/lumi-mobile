import type { Json } from "@/types/supabase";

/**
 * Runtime parsers for the `digests` columns that are genuinely `Json` in Postgres
 * (`emerging_signals`, `actionable_takeaways`).
 *
 * These are NOT a typing convenience. The database cannot guarantee the shape of a
 * jsonb column, and the values are written by an LLM in generate-digest — so the
 * only honest way to read them is to validate at the boundary. Both screens
 * previously did `(digest as any)?.emerging_signals ?? []`, which asserted a shape
 * nothing enforced: a malformed row would reach the renderer and crash on a missing
 * `.title`, rather than being dropped here.
 */

export interface EmergingSignal {
  id?: string;
  title: string;
  summary: string;
  why_it_matters?: string | null;
  category_hint?: string | null;
  confidence_level?: string;
  citations?: { source_name: string; source_url: string }[];
}

export interface Takeaway {
  label: "Watch" | "Risk" | "Opportunity" | string;
  text: string;
}

type JsonRecord = { [key: string]: Json | undefined };

const isRecord = (v: Json | undefined): v is JsonRecord =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const isNonEmptyString = (v: Json | undefined): v is string =>
  typeof v === "string" && v.length > 0;

/** Signals missing the fields EmergingSignalCard renders are dropped, not passed through. */
export function parseEmergingSignals(value: Json | null | undefined): EmergingSignal[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).flatMap((raw) => {
    if (!isNonEmptyString(raw.title) || typeof raw.summary !== "string") return [];
    const citations = Array.isArray(raw.citations)
      ? raw.citations
          .filter(isRecord)
          .flatMap((c) =>
            isNonEmptyString(c.source_name) && isNonEmptyString(c.source_url)
              ? [{ source_name: c.source_name, source_url: c.source_url }]
              : [],
          )
      : undefined;
    return [{
      id: typeof raw.id === "string" ? raw.id : undefined,
      title: raw.title,
      summary: raw.summary,
      why_it_matters: typeof raw.why_it_matters === "string" ? raw.why_it_matters : null,
      category_hint: typeof raw.category_hint === "string" ? raw.category_hint : null,
      confidence_level: typeof raw.confidence_level === "string" ? raw.confidence_level : undefined,
      ...(citations?.length ? { citations } : {}),
    }];
  });
}

/** ActionableTakeaway keys its icon off `label`, so both fields must be present. */
export function parseTakeaways(value: Json | null | undefined): Takeaway[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .flatMap((raw) =>
      isNonEmptyString(raw.label) && isNonEmptyString(raw.text)
        ? [{ label: raw.label, text: raw.text }]
        : [],
    );
}
