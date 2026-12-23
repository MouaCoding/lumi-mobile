import AsyncStorage from "@react-native-async-storage/async-storage";

const key = (userId: string) => `lumi_onboarded:${userId}`;

/**
 * Remembers on this device that a user finished onboarding. Read only when the
 * profile can't be loaded (e.g. opening the app offline), so a returning user
 * isn't sent back through onboarding, which would overwrite their settings.
 */
export async function rememberOnboarded(userId: string): Promise<void> {
  await AsyncStorage.setItem(key(userId), "1").catch(() => {});
}

export async function wasOnboarded(userId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(key(userId)).catch(() => null)) === "1";
}
