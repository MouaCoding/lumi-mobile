import { View } from "react-native";
import { Skeleton } from "@/components/ui/Skeleton";

export function SkeletonCard() {
  return (
    <View className="mx-4 mb-3 bg-card dark:bg-dark-card rounded-2xl border border-border dark:border-dark-border p-4">
      <View className="flex-row justify-between mb-3">
        <Skeleton width={80} height={12} rounded="full" />
        <Skeleton width={48} height={12} rounded="full" />
      </View>
      <Skeleton height={16} rounded="md" style={{ marginBottom: 8 }} />
      <Skeleton height={16} width="80%" rounded="md" style={{ marginBottom: 12 }} />
      <Skeleton height={13} rounded="md" style={{ marginBottom: 6 }} />
      <Skeleton height={13} rounded="md" style={{ marginBottom: 6 }} />
      <Skeleton height={13} width="75%" rounded="md" />
    </View>
  );
}
