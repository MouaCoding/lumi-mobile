import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { registerDeviceToken } from "./notificationService";
import type { AppNotification } from "../types";

// Expo Go (executionEnvironment === "storeClient") cannot receive remote push
// notifications on Android since SDK 53 and is degraded on iOS. Detect it so
// callers can fall back to local notifications for end-to-end testing.
export const isRunningInExpoGo =
  Constants.executionEnvironment === "storeClient";

const PUSH_REGISTRATION_MAX_RETRIES = 3;
const PUSH_REGISTRATION_INITIAL_DELAY_MS = 1_000;
const PUSH_TOKEN_TIMEOUT_MS = 8_000;

export type PushPermissionStatus = "granted" | "denied" | "undetermined";

export async function getPushPermissionStatus(): Promise<PushPermissionStatus> {
  const { status } = await Notifications.getPermissionsAsync();
  return status as PushPermissionStatus;
}

export async function requestPushPermission(): Promise<PushPermissionStatus> {
  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
      allowDisplayInCarPlay: false,
    },
  });
  return status as PushPermissionStatus;
}

export async function getExpoPushToken(): Promise<string | null> {
  if (!Device.isDevice) {
    console.warn("Push notifications require a physical device");
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    // Moot in Expo Go (push tokens can't be obtained there regardless); only
    // warn in real builds where a missing projectId is an actual misconfig.
    if (!isRunningInExpoGo) console.warn("Push tokens unavailable: add extra.eas.projectId to app.json");
    return null;
  }

  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return data;
  } catch (err) {
    console.error("getExpoPushToken:", err);
    return null;
  }
}

/**
 * Registers this device for push. Only shows the system permission prompt when
 * `prompt` is set: iOS allows it once, so it must not appear before the user has
 * asked for notifications.
 */
export async function registerForPushNotifications({
  prompt = false,
}: { prompt?: boolean } = {}): Promise<string | null> {
  if (!Device.isDevice) return null;

  const status = await getPushPermissionStatus();
  if (status === "denied") return null;
  if (status !== "granted" && !prompt) return null;

  const granted =
    status === "granted" ? "granted" : await requestPushPermission();
  if (granted !== "granted") return null;

  return registerForPushNotificationsWithRetry();
}

async function registerForPushNotificationsWithRetry(): Promise<string | null> {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    // Moot in Expo Go (push tokens can't be obtained there regardless); only
    // warn in real builds where a missing projectId is an actual misconfig.
    if (!isRunningInExpoGo) console.warn("Push tokens unavailable: add extra.eas.projectId to app.json");
    return null;
  }

  const osName = Device.osName?.toLowerCase();
  const platform: "ios" | "android" | "web" =
    osName === "ios" || osName === "android" ? osName : "web";

  for (let attempt = 0; attempt < PUSH_REGISTRATION_MAX_RETRIES; attempt++) {
    try {
      // Android requires a notification channel before token registration
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "Default",
          importance: AndroidImportance.MAX,
        });
      }

      const tokenResult = await Promise.race([
        Notifications.getExpoPushTokenAsync({ projectId }),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error("Token registration timeout")),
            PUSH_TOKEN_TIMEOUT_MS,
          ),
        ),
      ]);

      const token = tokenResult.data;

      await registerDeviceToken({
        expoPushToken: token,
        platform,
        deviceName: Device.deviceName ?? undefined,
        appVersion: Constants.expoConfig?.version ?? undefined,
      });

      return token;
    } catch (err) {
      const isLastAttempt = attempt === PUSH_REGISTRATION_MAX_RETRIES - 1;
      if (isLastAttempt) {
        console.warn(
          `[pushService] Push token registration failed after ${PUSH_REGISTRATION_MAX_RETRIES} attempts:`,
          (err as Error).message,
        );
        return null;
      }
      // Exponential backoff: 1 s â†’ 2 s â†’ 4 s
      await new Promise((resolve) =>
        setTimeout(resolve, PUSH_REGISTRATION_INITIAL_DELAY_MS * Math.pow(2, attempt)),
      );
    }
  }
  return null;
}

export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

export async function setupAndroidChannels(): Promise<void> {
  if (Device.osName !== "Android") return;

  try {
    await Notifications.setNotificationChannelAsync("default", {
      name: "General",
      importance: AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#174145",
    });

    await Notifications.setNotificationChannelAsync("digests", {
      name: "Digests",
      description: "Daily and weekly digest notifications",
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#174145",
      sound: "default",
    });

    await Notifications.setNotificationChannelAsync("breaking", {
      name: "Breaking News",
      description: "Breaking news and trending stories",
      importance: AndroidImportance.HIGH,
      lightColor: "#d18147",
      sound: "default",
    });

    await Notifications.setNotificationChannelAsync("billing", {
      name: "Billing",
      description: "Subscription and payment notifications",
      importance: AndroidImportance.HIGH,
      lightColor: "#174145",
    });
  } catch (err) {
    // Android then uses its fallback channel. Expo Go for SDK 59 always ends up here.
    console.warn("[pushService] setupAndroidChannels failed:", (err as Error).message);
  }
}

// Fires a local OS notification immediately. Works in Expo Go and dev builds.
// We use this to mirror Realtime-delivered notification rows to the system tray
// when running in Expo Go (where remote push tokens cannot be obtained).
export async function presentLocalNotification(
  notification: AppNotification,
): Promise<void> {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: notification.title,
        body: notification.body,
        data: {
          ...notification.data,
          notificationId: notification.id,
          type: notification.type,
        },
        sound: notification.priority === "low" ? undefined : "default",
      },
      trigger: null, // fire immediately
    });
  } catch (err) {
    console.warn("[pushService] presentLocalNotification failed:", (err as Error).message);
  }
}

export async function setBadgeCount(count: number): Promise<void> {
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, count));
  } catch {
    // Badge not supported on all platforms
  }
}

export async function clearBadge(): Promise<void> {
  await setBadgeCount(0);
}
