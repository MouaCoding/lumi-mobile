/**
 * Display metadata for story summary_blocks.block_type, replacing the
 * five-way conditional chain that used to re-render the same card shape with
 * different labels/colors per type (docs/ENGINEERING_AUDIT.md §5).
 *
 * [UNVERIFIED]: the DB's block_type enum (types/supabase.ts) currently only
 * defines "fact" | "interpretation" | "synthesis" — "deep_dive" and
 * "opposing_views" are kept here (and rendered by the caller) in case the
 * live schema has since been extended past what was hand-patched; they are
 * unreachable today if the enum truly has only three values.
 */
export interface BlockTypeStyle {
  label: string;
  containerClassName: string;
  labelClassName: string;
}

export const BLOCK_TYPE_STYLES: Record<string, BlockTypeStyle> = {
  fact: {
    label: "Fact",
    containerClassName: "bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 rounded-2xl p-4",
    labelClassName: "text-blue-800 dark:text-blue-300 font-semibold mb-1 text-xs uppercase tracking-wider",
  },
  interpretation: {
    label: "Analysis",
    containerClassName: "bg-purple-50 dark:bg-purple-950/40 border border-purple-100 dark:border-purple-900 rounded-2xl p-4",
    labelClassName: "text-purple-800 dark:text-purple-300 font-semibold mb-1 text-xs uppercase tracking-wider",
  },
  synthesis: {
    label: "Synthesis",
    containerClassName: "bg-green-50 dark:bg-green-950/40 border border-green-100 dark:border-green-900 rounded-2xl p-4",
    labelClassName: "text-green-800 dark:text-green-300 font-semibold mb-1 text-xs uppercase tracking-wider",
  },
  deep_dive: {
    label: "Deep dive",
    containerClassName: "",
    labelClassName: "text-foreground dark:text-dark-foreground font-semibold mb-2",
  },
  opposing_views: {
    label: "Other perspectives",
    containerClassName: "bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl p-4",
    labelClassName: "text-foreground dark:text-dark-foreground font-semibold mb-2",
  },
};
