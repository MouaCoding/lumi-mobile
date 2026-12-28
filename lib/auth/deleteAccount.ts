import { supabase } from "@/lib/supabase";

/** Deletes the account for good, then ends the session. Throws if it's still there. */
export async function deleteAccount(): Promise<void> {
  // invoke() reports failures in `error` instead of throwing.
  const { error } = await supabase.functions.invoke("delete-account");
  if (error) throw error;
  await supabase.auth.signOut();
}
