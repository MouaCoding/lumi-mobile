import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAppStore } from "@/lib/store";

export interface Credits {
  creditsUsed: number;
  creditsLimit: number;
  creditsRemaining: number;
  resetAt: string | null;
}

export function useCredits() {
  const userId = useAppStore((s) => s.userId);
  const setCredits = useAppStore((s) => s.setCredits);

  return useQuery<Credits>({
    queryKey: ["credits", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_credits")
        .select("credits_used, credits_limit, reset_at")
        .eq("user_id", userId!)
        .maybeSingle();

      if (error) throw error;

      const used = data?.credits_used ?? 0;
      const limit = data?.credits_limit ?? 10;
      const resetAt = data?.reset_at ?? null;

      setCredits(used, limit, resetAt);

      return {
        creditsUsed: used,
        creditsLimit: limit,
        creditsRemaining: Math.max(0, limit - used),
        resetAt,
      };
    },
    enabled: !!userId,
    staleTime: 60 * 1000, // 1 minute
    refetchOnWindowFocus: false,
  });
}
