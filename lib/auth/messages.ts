/** Loose check for obvious typos; the server has the final say. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/** Turns an auth failure into something the user can act on. */
export function authErrorMessage(err: unknown): string {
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
  if (/rate limit|too many requests/i.test(message)) {
    return "Too many attempts. Wait a minute, then try again.";
  }
  return message || "Something went wrong. Please try again.";
}
