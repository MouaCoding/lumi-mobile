import { supabase } from "@/lib/supabase";

/** Whether this session still needs a code from the user's authenticator app. */
export async function needsCode(): Promise<boolean> {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

/** The id of the authenticator app the user set up, or null without one. */
export async function getAuthenticatorId(): Promise<string | null> {
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data.totp[0]?.id ?? null;
}

/** A QR code as one path, `size` units wide and high. */
export interface QrDrawing {
  path: string;
  size: number;
}

/**
 * Supabase draws the code as an SVG of a few thousand squares, which is a lot of
 * views for a phone, and with a fixed size in pixels. One path is quick to draw
 * and scales.
 */
export function readQrCode(svg: string): QrDrawing {
  const squares = svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" style="fill:black/g);
  return {
    path: Array.from(squares, ([, x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`).join(""),
    size: Number(/<svg width="(\d+)"/.exec(svg)?.[1] ?? 0),
  };
}

export interface AuthenticatorSetup {
  factorId: string;
  /** For typing into the app by hand. Also the way back in after losing the phone. */
  secret: string;
  /** otpauth:// link that opens the authenticator app. */
  uri: string;
  qr: QrDrawing;
}

/** Starts setting up an authenticator app. It counts once a code is confirmed. */
export async function startAuthenticatorSetup(): Promise<AuthenticatorSetup> {
  const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
  if (listError) throw listError;
  // A setup that was started and left would block this one, which has the same name.
  for (const factor of factors.all) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Authenticator app",
    issuer: "Lumi",
  });
  if (error) throw error;
  const { secret, uri, qr_code } = data.totp;
  return { factorId: data.id, secret, uri, qr: readQrCode(qr_code) };
}

/** Checks a code. The first right one also finishes the setup. */
export async function confirmCode(factorId: string, code: string): Promise<void> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

/** Finishes signing in with a code. The session tells useAuth to carry on. */
export async function confirmSignIn(code: string): Promise<void> {
  const factorId = await getAuthenticatorId();
  if (factorId) return confirmCode(factorId, code);
  // Turned off on another device since: a new session knows no code is needed.
  const { error } = await supabase.auth.refreshSession();
  if (error) throw error;
}

export async function removeAuthenticator(factorId: string): Promise<void> {
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
  // Without this the session keeps saying a code is needed until it expires.
  await supabase.auth.refreshSession();
}
