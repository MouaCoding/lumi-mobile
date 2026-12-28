import { View } from "react-native";
import { LumiAnimation } from "@/components/LumiAnimation";

export function PageLoadingSpinner({ size = 64 }: { size?: number }) {
  return (
    <View className="py-4 items-center" accessible accessibilityRole="progressbar" accessibilityLabel="Loading">
      <LumiAnimation state="loading" size={size} />
    </View>
  );
}
