import { useCallback, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { LumiAnimation, type LumiState } from "@/components/LumiAnimation";

const LUMI_SIZE = 76;

interface PageHeaderProps {
  title: string;
  subtitle: string;
  /** Small text next to the title, such as a count. */
  note?: string;
  /** Leave out while the page itself shows Lumi, so there's only ever one. */
  lumi?: LumiState;
}

/** The top of a tab, where Lumi does its thing each time you come by. */
export function PageHeader({ title, subtitle, note, lumi }: PageHeaderProps) {
  const [visits, setVisits] = useState(0);
  const isFirstVisit = useRef(true);
  useFocusEffect(
    useCallback(() => {
      // The first time, it's already playing.
      if (isFirstVisit.current) isFirstVisit.current = false;
      else setVisits((n) => n + 1);
    }, []),
  );

  return (
    <View className="flex-row items-center px-5 pt-4 pb-3 gap-3">
      <View className="flex-1 justify-center" style={{ minHeight: LUMI_SIZE }}>
        <View className="flex-row items-baseline gap-2">
          <Text
            accessibilityRole="header"
            className="text-3xl font-display text-primary dark:text-dark-foreground"
          >
            {title}
          </Text>
          {note && (
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm">{note}</Text>
          )}
        </View>
        <Text className="text-muted-foreground dark:text-dark-muted-foreground text-sm mt-1">
          {subtitle}
        </Text>
      </View>
      {lumi && <LumiAnimation key={visits} state={lumi} size={LUMI_SIZE} rest />}
    </View>
  );
}
