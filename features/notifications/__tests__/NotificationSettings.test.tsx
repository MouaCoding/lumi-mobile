/**
 * Turning push on: the phone has to allow it, the phone has to be registered,
 * and the choice has to be saved. Missing any one means no notifications.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

const mockPhone = { allowed: "undetermined", answer: "granted" };
const mockSave = jest.fn();
const mockRegister = jest.fn();
const mockSendTest = jest.fn();
const mockAlert = jest.fn();

jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 5, HIGH: 6, MAX: 7 },
  getPermissionsAsync: () => Promise.resolve({ status: mockPhone.allowed }),
  requestPermissionsAsync: () => {
    mockPhone.allowed = mockPhone.answer;
    return Promise.resolve({ status: mockPhone.answer });
  },
  getExpoPushTokenAsync: () => Promise.resolve({ data: "ExponentPushToken[this-phone]" }),
}));
jest.mock("expo-device", () => ({ osName: "iOS", isDevice: true }));
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { executionEnvironment: "standalone", expoConfig: { extra: { eas: { projectId: "project" } } } },
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock("@/components/LumiAnimation", () => ({ LumiAnimation: () => null }));
jest.mock("@/lib/dialog", () => ({ showAlert: (...args: unknown[]) => mockAlert(...args) }));
jest.mock("../services/notificationService", () => ({
  fetchNotificationPreferences: () => Promise.resolve({ push_enabled: mockPhone.allowed === "granted" }),
  upsertNotificationPreferences: (updates: unknown) => mockSave(updates),
  registerDeviceToken: (registration: unknown) => mockRegister(registration),
  sendTestNotification: (channels: unknown) => mockSendTest(channels),
}));

import { useAppStore } from "@/lib/store";
import { NotificationSettings } from "../screens/NotificationSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let screen: ReactTestRenderer;
let queryClient: QueryClient;

/** Lets queries, saves and permission answers land. */
const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(20); });

async function open() {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    screen = create(
      <QueryClientProvider client={queryClient}>
        <NotificationSettings />
      </QueryClientProvider>,
    );
  });
  await settle();
}

const shows = (text: string) => JSON.stringify(screen.toJSON()).includes(text);

async function turnPushOn() {
  const [pushSwitch] = screen.root.findAll(
    (node) => node.props.accessibilityLabel === "Push Notifications" && !!node.props.onValueChange,
  );
  await act(async () => pushSwitch.props.onValueChange(true));
  await settle();
}

async function press(label: string) {
  const [text] = screen.root.findAll((node) => node.props.children === label);
  let button: ReactTestInstance | null = text;
  while (button && !button.props.onPress) button = button.parent;
  await act(async () => button?.props.onPress());
  await settle();
}

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(mockPhone, { allowed: "undetermined", answer: "granted" });
  for (const mock of [mockSave, mockRegister, mockSendTest]) mock.mockReset().mockResolvedValue(undefined);
  mockAlert.mockReset();
  useAppStore.setState({ userId: "u1" });
});

afterEach(async () => {
  await act(async () => screen.unmount());
  queryClient.clear();
  jest.useRealTimers();
});

describe("turning push notifications on", () => {
  // It used to stop at the phone's permission and leave the switch off.
  it("saves the choice and registers the phone once the user allows them", async () => {
    await open();
    await turnPushOn();
    expect(mockSave).not.toHaveBeenCalled();

    await press("Turn on notifications");
    expect(mockSave).toHaveBeenCalledWith({ push_enabled: true });
    expect(mockRegister).toHaveBeenCalledWith(
      expect.objectContaining({ expoPushToken: "ExponentPushToken[this-phone]" }),
    );
  });

  // A phone only asks once, so asking again does nothing.
  it("points to the phone's settings when they're blocked there", async () => {
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    mockPhone.answer = "denied";
    await open();
    await turnPushOn();
    await press("Turn on notifications");
    expect(shows("Your phone is blocking them")).toBe(true);

    await press("Open settings");
    expect(openSettings).toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
    openSettings.mockRestore();
  });

  it("notices when they've been allowed in the phone's settings meanwhile", async () => {
    await open();
    mockPhone.allowed = "granted";
    await turnPushOn();
    expect(shows("Want a heads-up?")).toBe(false);
    expect(mockSave).toHaveBeenCalledWith({ push_enabled: true });
  });
});

describe("the test notification", () => {
  beforeEach(() => { mockPhone.allowed = "granted"; });

  it("goes out as a push", async () => {
    mockSendTest.mockResolvedValue("sent");
    await open();
    await press("Send a test notification");
    expect(mockSendTest).toHaveBeenCalledWith(["push"]);
    expect(mockAlert).toHaveBeenCalledWith("success", "Test sent", expect.any(String));
  });

  it("says so when quiet hours hold it back", async () => {
    mockSendTest.mockResolvedValue("deferred");
    await open();
    await press("Send a test notification");
    expect(mockAlert).toHaveBeenCalledWith("info", "It's quiet time", expect.any(String));
  });
});
