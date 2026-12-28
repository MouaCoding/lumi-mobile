import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

// Asked once at startup so the first screen usually has the answer already.
let lastKnown = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((on) => {
    lastKnown = on;
  })
  .catch(() => {});

/** Whether the device asks apps to avoid motion. Follows changes while open. */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(lastKnown);

  useEffect(() => {
    let mounted = true;
    const update = (on: boolean) => {
      lastKnown = on;
      if (mounted) setReduced(on);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", update);
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}
