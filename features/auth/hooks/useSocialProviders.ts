import { useQuery } from "@tanstack/react-query";
import { fetchSocialProviders } from "@/lib/auth/providers";

/** The providers to offer. None until they're known, and none if asking fails. */
export function useSocialProviders() {
  const { data } = useQuery({ queryKey: ["social_providers"], queryFn: fetchSocialProviders });
  return data ?? [];
}
