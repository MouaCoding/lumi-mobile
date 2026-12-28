/** Loose check for obvious typos; the server has the final say. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** What's wrong with a password someone is choosing, or "" when it's fine. */
export function newPasswordError(password: string): string {
  return password.length >= 8 ? "" : "Use at least 8 characters.";
}

/**
 * Turns an auth failure into something the user can act on. `fallback` replaces
 * the server's own words when the failure isn't one of the known ones.
 */
export function authErrorMessage(err: unknown, fallback?: string): string {
  const message = err instanceof Error ? err.message : String(err);
  if (/network request failed|failed to fetch|load failed/i.test(message)) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  if (/invalid login credentials/i.test(message)) {
    return "That email and password don't match. Try again or reset your password.";
  }
  if (/already registered|already been registered/i.test(message)) {
    return "That email already has an account. Sign in instead.";
  }
  if (/invalid totp|mfa_verification_failed/i.test(message)) {
    return "That code didn't work. Enter the newest one from your authenticator app.";
  }
  if (/getting user email from external provider/i.test(message)) {
    return "They didn't share your email address, and Lumi needs one. Allow it and try again, or sign up with your email.";
  }
  if (/rate limit|too many requests/i.test(message)) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  return fallback ?? (message || "Something went wrong. Please try again.");
}
