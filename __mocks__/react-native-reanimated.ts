/** Without its animations: the real one needs native code to load. */
interface Builder {
  duration: () => Builder;
  delay: () => Builder;
}
const animation: Builder = {
  duration: () => animation,
  delay: () => animation,
};

export const FadeIn = animation;
export const FadeInDown = animation;
export const FadeInUp = animation;
export const FadeOutUp = animation;
export const ZoomIn = animation;

export const useSharedValue = <T>(value: T) => ({ value, get: () => value, set: () => {} });
export const useAnimatedStyle = <T>(style: () => T): T => style();
export const withTiming = <T>(value: T): T => value;
export const withSpring = <T>(value: T): T => value;
export const withSequence = <T>(...values: T[]): T => values[values.length - 1];

const Animated = { View: "View" };
export default Animated;
