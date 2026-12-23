import { Alert, Platform, type AlertButton } from "react-native";

/**
 * Cross-platform replacement for `Alert.alert`.
 *
 * react-native-web ships `Alert.alert` as an empty function, so on web every
 * error message and every confirmation (sign out, delete account) silently did
 * nothing. Native keeps the system alert; web uses the browser's dialogs.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== "web") {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;
  const cancel = buttons?.find((b) => b.style === "cancel");
  const action = buttons?.find((b) => b.style !== "cancel");

  if (cancel && action) {
    const chosen = window.confirm(text) ? action : cancel;
    chosen.onPress?.();
    return;
  }

  window.alert(text);
  (action ?? cancel)?.onPress?.();
}
