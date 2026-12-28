import { Stack } from "expo-router";

// Without a start path (Expo Go gives none) the router opens the first screen
// alphabetically, which here would be sign-in.
export const unstable_settings = {
  anchor: "welcome",
};

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: "fade" }} />
  );
}
