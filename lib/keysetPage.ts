/**
 * Shared keyset ("seek") pagination helpers. Stories, bookmarks, and digests
 * each hand-built the same `.or("col.lt.X,and(col.eq.X,id.lt.Y)")` cursor
 * filter and next-cursor logic (docs/ENGINEERING_AUDIT.md §3) — this is the
 * one place that pattern lives now, and the one place cursor values are
 * validated before being interpolated into a PostgREST filter string.
 */

export interface KeysetCursor {
  primary: string;
  tiebreaker: string;
}

// Real cursor values always come from a previous page's own row data
// (ISO timestamps, dates, or UUIDs) — never from user input. This allowlist is
// defense-in-depth so a future refactor that lets user input reach the cursor
// can't inject unintended `.or()` filter grammar via a comma/paren
// (docs/ENGINEERING_AUDIT.md §11).
const SAFE_CURSOR_VALUE = /^[A-Za-z0-9:_.+-]{1,64}$/;

export function isSafeCursorValue(value: string): boolean {
  return SAFE_CURSOR_VALUE.test(value);
}

/** Builds the `.or(...)` filter expression for a two-column keyset cursor. */
export function buildKeysetOrFilter(
  primaryColumn: string,
  tiebreakerColumn: string,
  cursor: KeysetCursor,
): string {
  if (!isSafeCursorValue(cursor.primary) || !isSafeCursorValue(cursor.tiebreaker)) {
    throw new Error(`Invalid pagination cursor for ${primaryColumn}/${tiebreakerColumn}`);
  }
  return (
    `${primaryColumn}.lt.${cursor.primary},` +
    `and(${primaryColumn}.eq.${cursor.primary},${tiebreakerColumn}.lt.${cursor.tiebreaker})`
  );
}

/** Derives the next page's cursor from the last row of the current page, or
 * null when the page came back short (no more rows). */
export function nextKeysetCursor<T>(
  items: T[],
  pageSize: number,
  primaryColumn: keyof T,
  tiebreakerColumn: keyof T,
): KeysetCursor | null {
  if (items.length < pageSize) return null;
  const last = items[items.length - 1];
  return {
    primary: String(last[primaryColumn]),
    tiebreaker: String(last[tiebreakerColumn]),
  };
}
