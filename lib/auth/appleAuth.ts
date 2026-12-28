import * as AppleAuthentication from "expo-apple-authentication";
import { supabase } from "@/lib/supabase";

/** The iPhone's own Apple sign-in. False when the user backed out. */
export async function signInWithApple(): Promise<boolean> {
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (err) {
    if ((err as { code?: string }).code === "ERR_REQUEST_CANCELED") return false;
    throw err;
  }

  const { identityToken, fullName } = credential;
  if (!identityToken) throw new Error("Apple did not return an identity token");

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: "apple",
    token: identityToken,
  });

  if (error) throw error;

  // Apple only provides fullName on the very first sign-in. Persist it immediately.
  if (data.user && fullName?.givenName) {
    const displayName = [fullName.givenName, fullName.familyName].filter(Boolean).join(" ");
    await supabase
      .from("profiles")
      .upsert({ id: data.user.id, display_name: displayName }, { onConflict: "id" });
  }
  return true;
}
