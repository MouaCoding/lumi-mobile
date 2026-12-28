/**
 * Android also hands the app the link that ends a Google, Facebook or Apple
 * sign-in. lib/auth/oauth.ts is waiting for it, and it isn't a screen.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
  return /(^|\/)auth\/callback([?#]|$)/.test(path) ? null : path;
}
