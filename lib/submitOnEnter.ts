import { Platform, type TextInputProps } from "react-native";

/**
 * Props that make a multiline message box send on Enter while keeping the
 * keyboard open. On web Shift+Enter still adds a line; there a multiline input
 * never fires onSubmitEditing, so the key press is handled directly.
 */
export function submitOnEnter(
  onSubmit: () => void,
): Pick<TextInputProps, "submitBehavior" | "onSubmitEditing" | "onKeyPress" | "returnKeyType"> {
  if (Platform.OS !== "web") {
    return { returnKeyType: "send", submitBehavior: "submit", onSubmitEditing: onSubmit };
  }
  return {
    onKeyPress: (e) => {
      const { key, shiftKey, isComposing } = e.nativeEvent as unknown as KeyboardEvent;
      if (key !== "Enter" || shiftKey || isComposing) return;
      e.preventDefault();
      onSubmit();
    },
  };
}
