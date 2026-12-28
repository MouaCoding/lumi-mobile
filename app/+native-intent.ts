/**
 * Links that something else handles, so the router leaves them alone. Android
 * also hands the app the one that ends a Google, Facebook or Apple sign-in, which
 * lib/auth/oauth.ts is waiting for. lib/auth/passwordReset.ts opens the one from a
 * reset email, which holds a session.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string | null {
  return /(^|\/)(auth\/callback|new-password)([?#]|$)/.test(path) ? null : path;
}
