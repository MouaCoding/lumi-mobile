import { useQuery } from "@tanstack/react-query";
import { getAuthenticatorId } from "@/lib/auth/mfa";
import { useAppStore } from "@/lib/store";

/** The user's authenticator app: its id, or null when two-step verification is off. */
export function useAuthenticator() {
  const userId = useAppStore((s) => s.userId);
  const hasPassword = useAppStore((s) => s.hasPassword);
  return useQuery({
    queryKey: ["authenticator", userId],
    queryFn: getAuthenticatorId,
    enabled: Boolean(userId) && hasPassword,
  });
}
