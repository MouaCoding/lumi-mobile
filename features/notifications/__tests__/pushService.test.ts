import * as Notifications from "expo-notifications";
import { setupAndroidChannels } from "../services/pushService";

jest.mock("expo-device", () => ({ osName: "Android", isDevice: true }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { executionEnvironment: "storeClient" } }));
jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6, MAX: 7 },
  setNotificationChannelAsync: jest.fn(),
}));
jest.mock("../services/notificationService", () => ({ registerDeviceToken: jest.fn() }));

const createChannel = Notifications.setNotificationChannelAsync as jest.Mock;

describe("setupAndroidChannels", () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    createChannel.mockReset();
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  it("creates every channel", async () => {
    createChannel.mockResolvedValue(null);
    await setupAndroidChannels();
    expect(createChannel.mock.calls.map(([id]) => id)).toEqual(["default", "digests", "breaking", "billing"]);
    expect(warn).not.toHaveBeenCalled();
  });

  // Expo Go for SDK 59 rejects every channel call. The caller doesn't await
  // this, so a rejection would surface as an uncaught error over the app.
  it("reports a failure without rejecting", async () => {
    createChannel.mockRejectedValue(new Error("channel manager unavailable"));
    await expect(setupAndroidChannels()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("setupAndroidChannels"), "channel manager unavailable");
  });
});
