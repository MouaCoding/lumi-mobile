import { AccessibilityInfo } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { LumiDialogHost } from "../LumiDialogHost";
import { showAlert, useDialogStore } from "@/lib/dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("expo-image", () => ({ Image: "ExpoImage" }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let host: ReactTestRenderer;
const text = () => JSON.stringify(host.toJSON());
const press = (label: string) =>
  act(async () => {
    host.root
      .find((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function")
      .props.onPress();
  });

beforeEach(async () => {
  jest.useFakeTimers();
  jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  useDialogStore.setState({ dialog: null, toast: null });
  await act(async () => {
    host = create(<LumiDialogHost />);
  });
});
afterEach(async () => {
  await act(async () => host.unmount());
  jest.useRealTimers();
});

it("closes good news by itself", async () => {
  await act(async () => showAlert("success", "You're on Premium"));
  expect(text()).toContain("You're on Premium");
  await act(async () => jest.advanceTimersByTime(10_000));
  expect(useDialogStore.getState().toast).toBeNull();
});

it("keeps a failure on screen until it's dismissed", async () => {
  await act(async () => showAlert("danger", "Couldn't save your changes"));
  await act(async () => jest.advanceTimersByTime(60_000));
  expect(text()).toContain("Couldn't save your changes");
  await press("Dismiss");
  expect(useDialogStore.getState().toast).toBeNull();
});

it("runs only the choice that was pressed", async () => {
  const signOut = jest.fn();
  const cancel = jest.fn();
  await act(async () =>
    showAlert("warning", "Sign out?", undefined, [
      { text: "Cancel", style: "cancel", onPress: cancel },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]),
  );
  await press("Sign out");
  expect(signOut).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();
  expect(useDialogStore.getState().dialog).toBeNull();
  // Modal loads on first use, which takes a while when jest's cache is empty.
}, 60_000);
