import { Text, View } from "react-native";
import { LumiAnimation, type LumiState } from "@/components/LumiAnimation";

/** Lumi at the end of a list, so it's clear there's nothing more to load. */
export function EndNote({ message, lumi = "calm" }: { message: string; lumi?: LumiState }) {
  return (
    <View className="items-center pt-4 pb-6 gap-1">
      <LumiAnimation state={lumi} size={72} />
      <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{message}</Text>
    </View>
  );
}
