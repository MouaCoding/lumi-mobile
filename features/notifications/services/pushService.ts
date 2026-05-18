import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { registerDeviceToken } from "./notificationService";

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
    console.warn("Push tokens unavailable: add extra.eas.projectId to app.json");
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

export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  const status = await getPushPermissionStatus();
  if (status === "denied") return null;

  const granted =
    status === "granted" ? "granted" : await requestPushPermission();
  if (granted !== "granted") return null;

  const token = await getExpoPushToken();
  if (!token) return null;

  const osName = Device.osName?.toLowerCase();
  const platform: "ios" | "android" | "web" =
    osName === "ios" || osName === "android" ? osName : "web";

  await registerDeviceToken({
    expoPushToken: token,
    platform,
    deviceName: Device.deviceName ?? undefined,
    appVersion: Constants.expoConfig?.version ?? undefined,
  });

  return token;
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

  await Notifications.setNotificationChannelAsync("default", {
    name: "General",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#0f3438",
  });

  await Notifications.setNotificationChannelAsync("digests", {
    name: "Digests",
    description: "Daily and weekly digest notifications",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#0f3438",
    sound: "default",
  });

  await Notifications.setNotificationChannelAsync("breaking", {
    name: "Breaking News",
    description: "Breaking news and trending stories",
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: "#c47c3a",
    sound: "default",
  });

  await Notifications.setNotificationChannelAsync("billing", {
    name: "Billing",
    description: "Subscription and payment notifications",
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: "#0f3438",
  });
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
