import { Platform } from "react-native";
import { removeDeviceToken } from "@/features/notifications/services/notificationService";
import { supabase } from "@/lib/supabase";

/** Ends the user's session on all their devices, and push notifications with it. */
export async function signOut(): Promise<void> {
  // Goes first: the backend only removes push tokens for someone signed in.
  if (Platform.OS !== "web") {
    await removeDeviceToken().catch((err) => console.warn("[signOut] push token stays:", err));
  }
  await supabase.auth.signOut();
}
