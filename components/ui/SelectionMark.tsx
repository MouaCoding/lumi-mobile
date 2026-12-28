import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { Check } from "@/components/icons";
import { COLORS, MOTION } from "@/constants/theme";

const TICK = ZoomIn.duration(MOTION.feedback);

/** The round mark on a choice, ticked when it's on. */
export function SelectionMark({ active }: { active: boolean }) {
  return (
    <View
      className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
        active ? "bg-primary border-primary" : "border-border dark:border-dark-border"
      }`}
    >
      {active && (
        <Animated.View entering={TICK}>
          <Check size={11} weight="bold" color={COLORS.primaryForeground} />
        </Animated.View>
      )}
    </View>
  );
}
