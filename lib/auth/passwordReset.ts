import AsyncStorage from "@react-native-async-storage/async-storage";
import { makeRedirectUri } from "expo-auth-session";
import * as Crypto from "expo-crypto";
import { authErrorMessage } from "@/lib/auth/messages";
import { signOut } from "@/lib/auth/signOut";
import { showAlert } from "@/lib/dialog";
import { useAppStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";

const LAST_LINK_KEY = "lumi_last_reset_link";

/** Emails a link that opens the app on the screen for a new password. */
export async function sendResetLink(email: string): Promise<void> {
  const redirectTo = makeRedirectUri({ scheme: "lumi", path: "new-password" });
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export async function saveNewPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

let queue = Promise.resolve();

/**
 * Signs in with the link from the email, and has AuthGate ask for a new
 * password. Does nothing with other links. One at a time, because a phone can
 * hand over the link it was started with twice.
 */
export function openResetLink(url: string): Promise<void> {
  queue = queue.then(() => open(url)).catch((err) => {
    console.warn("[openResetLink]", err);
    showAlert("danger", "Couldn't open that link", authErrorMessage(err, "Ask for a new one and try again."));
  });
  return queue;
}

async function open(url: string): Promise<void> {
  const [address, fragment] = url.split("#");
  if (!fragment || !/(^|\/)new-password(\?|$)/.test(address)) return;

  const params = new URLSearchParams(fragment);
  if (params.has("error_code")) {
    showAlert(
      "warning",
      "That link doesn't work anymore",
      "Reset links work once, and not for long. Tap “Forgot password?” on the sign-in screen for a new one.",
    );
    return;
  }
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (!access_token || !refresh_token || !(await isNewLink(url))) return;

  const { data } = await supabase.auth.getSession();
  if (data.session) await signOut("local");

  // Before the session, or AuthGate opens the feed first.
  const { setChoosingPassword } = useAppStore.getState();
  setChoosingPassword(true);
  try {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  } catch (err) {
    setChoosingPassword(false);
    throw err;
  }
}

/**
 * Android hands over the same link again when it restarts the app later, and
 * opening it then would sign the user out. Remembers a hash, since the link
 * itself holds a session.
 */
async function isNewLink(url: string): Promise<boolean> {
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, url);
  if ((await AsyncStorage.getItem(LAST_LINK_KEY)) === hash) return false;
  await AsyncStorage.setItem(LAST_LINK_KEY, hash);
  return true;
}
